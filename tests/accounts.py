"""Two isolated browsers against a simulated Supabase API. Run via vercel.py --accounts."""
import os
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

api = 'https://gamelog-test.invalid'
base = os.environ['GAMELOG_URL']
rows = {}
images = {}
logout_status = 204
patch_bytes = []
calls = []

def respond(route):
    req = route.request
    url = urlparse(req.url)
    params = parse_qs(url.query)
    path = url.path
    calls.append(path)
    if path == '/rest/v1/rpc/username_available':
        return route.fulfill(json=req.post_data_json['candidate'].lower() != 'ocupado')
    if path == '/auth/v1/token' and params.get('grant_type') == ['pkce']:
        assert req.post_data_json['code_verifier']
        return route.fulfill(json={'access_token':'uno','refresh_token':'local-test','expires_in':3600,
            'token_type':'bearer','user':{'id':'uno','email':'uno@example.com'}})
    if path == '/auth/v1/user' and req.method == 'PUT':
        assert 'password' in req.post_data_json
        return route.fulfill(json={'id':'uno','email':'uno@example.com'})
    if path in ['/auth/v1/signup','/auth/v1/token','/auth/v1/recover']:
        code = req.post_data_json['email'].split('@')[0]
        if code in ['email_not_confirmed','user_already_exists','user_not_found']:
            return route.fulfill(status=400,json={'error_code':code,'message':code})
    if path == '/auth/v1/recover':
        assert params['redirect_to'] == [base]
        return route.fulfill(json={})
    if path == '/auth/v1/signup':
        assert params['redirect_to'] == [base]
        assert req.post_data_json['data']['username'] == req.post_data_json['email'].split('@')[0]
        if req.post_data_json['email'] == 'smtp@example.com':
            return route.fulfill(status=500, json={'error_code':'unexpected_failure','message':'Error sending confirmation email'})
        if req.post_data_json['email'] == 'externo@example.com':
            return route.fulfill(status=400, json={'code':'email_address_not_authorized',
                'error_code':'email_address_not_authorized','message':'Email address not authorized'})
        return route.fulfill(json={'id': 'new', 'email': req.post_data_json['email']})
    if path == '/auth/v1/token':
        email = req.post_data_json['email']
        uid = email.split('@')[0]
        return route.fulfill(json={'access_token': uid, 'refresh_token':'local-test',
            'expires_in':3600, 'token_type':'bearer', 'user':{'id':uid,'email':email}})
    if path == '/auth/v1/logout':
        if logout_status == 204:
            return route.fulfill(status=204)
        return route.fulfill(status=logout_status,json={'message':'Error'})
    uid = req.headers['authorization'].split()[-1]
    if path == '/rest/v1/gamelog_images':
        if req.method == 'POST':
            image = req.post_data_json
            assert image['user_id'] == uid
            images[(uid, image['id'])] = image
            return route.fulfill(status=201)
        assert params['user_id'] == ['eq.' + uid]
        return route.fulfill(json=[v for (u,i),v in images.items() if u == uid and i in params['id'][0]])
    assert path == '/rest/v1/gamelog_libraries', path
    row = rows.get(uid)
    if req.method == 'POST':
        body = req.post_data_json
        assert body['user_id'] == uid and not row
        rows[uid] = {'profile': {}, 'games': [], **body}
    else:
        assert params['user_id'] == ['eq.' + uid]
        if req.method == 'GET':
            unchanged = row and params.get('revision') == ['neq.' + row['revision']]
            return route.fulfill(json=[] if not row or unchanged else [row])
        assert req.method == 'PATCH'
        if params['revision'] != ['eq.' + row['revision']]:
            return route.fulfill(json=[])
        assert 'data:image' not in req.post_data
        patch_bytes.append(len(req.post_data.encode()))
        row.update(req.post_data_json)
    return route.fulfill(json=[{'revision':rows[uid]['revision']}])

def btn(page, name):
    return page.get_by_role('button',name=name,exact=True)

def login(page, uid, register=False):
    btn(page,'Opciones de biblioteca').click()
    btn(page,'Iniciar sesión').click()
    expect(page.get_by_label('Correo electrónico')).to_be_visible()
    if register:
        btn(page,'Crear cuenta').click()
        page.locator('input[name=username]').fill(uid)
    else:
        expect(page.locator('input[name=username]')).to_have_count(0)
    page.get_by_label('Correo electrónico').fill(uid+'@example.com')
    page.get_by_label('Contraseña',exact=True).fill('example12345')
    page.locator('dialog [type=submit]').click()

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',headless=True)
    errors = []
    def new_page(width):
        page = browser.new_page(locale='es-ES',viewport={'width':width,'height':820})
        page.set_default_timeout(6000)
        page.route(api+'/**',respond)
        page.add_init_script("""document.addEventListener('securitypolicyviolation',e =>
          console.error('CSP violation ' + e.effectiveDirective))""")
        page.on('console',lambda msg: errors.append(msg.text) if msg.text.startswith('CSP violation') else None)
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(base,wait_until='networkidle')
        return page
    desktop = new_page(1320)
    phone = new_page(390)
    login(phone,'Ocupado',True)
    expect(phone.get_by_role('alert')).to_contain_text('ocupado')
    assert '/auth/v1/signup' not in calls
    btn(phone,'Cerrar').click()
    for uid in ['externo','smtp']:
        login(phone,uid,True)
        expect(phone.get_by_role('alert')).to_contain_text('No se pudo enviar el correo')
        btn(phone,'Cerrar').click()
    for code in ['email_not_confirmed','user_already_exists','user_not_found']:
        login(phone,code,True)
        expect(phone.get_by_text('Revisa tu correo',exact=False)).to_be_visible()
        btn(phone,'Cerrar').click()
        login(phone,code)
        expect(phone.get_by_role('alert')).to_contain_text('No se pudo iniciar sesión')
        btn(phone,'Cerrar').click()
    login(phone,'uno',True)
    expect(phone.get_by_text('Revisa tu correo',exact=False)).to_be_visible()
    btn(phone,'Cerrar').click()
    btn(desktop,'Explorar').click()
    btn(desktop,'Añadir Super Mario Odyssey').click()
    desktop.locator('dialog input[type=file]').set_input_files('public/covers/1245620.jpg')
    expect(desktop.locator('dialog img.cover')).to_have_attribute('src', __import__('re').compile('data:image/'))
    desktop.locator('dialog [type=submit]').click()
    expect(btn(desktop,'Editar Super Mario Odyssey')).to_be_visible()
    login(desktop,'uno')
    btn(desktop,'Copiar a mi cuenta').click()
    desktop.locator('dialog .primary').click()
    expect(btn(desktop,'Editar Super Mario Odyssey')).to_be_visible()
    login(phone,'uno')
    expect(btn(phone,'Editar Super Mario Odyssey')).to_be_visible()
    btn(phone,'Editar Super Mario Odyssey').click()
    btn(desktop,'Editar perfil').click()
    desktop.get_by_label('Nombre de usuario').fill('Nube')
    desktop.locator('input[aria-label="Foto de perfil"]').set_input_files('public/covers/620.jpg')
    expect(desktop.locator('.profile-picture img')).to_have_count(1)
    btn(desktop,'Guardar cambios').click()
    expect(desktop.locator('h1')).to_have_text('Nube')
    phone.get_by_label('Notas').fill('Conflicto')
    btn(phone,'Guardar cambios').click()
    expect(phone.get_by_role('alert')).to_contain_text('otro dispositivo')
    btn(phone,'Cerrar').click()
    expect(phone.locator('h1')).to_have_text('Nube')
    assert rows['uno']['profile']['avatar'].startswith('image:')
    assert rows['uno']['games'][0]['cover'].startswith('image:')
    expect(phone.locator('.portrait img')).to_have_count(1)
    sent_before = calls.count('/rest/v1/gamelog_images')
    btn(phone,'Editar Super Mario Odyssey').click()
    phone.get_by_label('Notas').fill('Desde el móvil')
    btn(phone,'Guardar cambios').click()
    expect(phone.locator('dialog')).to_have_count(0)
    assert sent_before == calls.count('/rest/v1/gamelog_images')
    print('PATCH de nota',patch_bytes[-1],'bytes, sin imágenes')
    desktop.evaluate("window.dispatchEvent(new Event('focus'))")
    desktop.wait_for_timeout(350)
    btn(desktop,'Editar Super Mario Odyssey').click()
    expect(desktop.get_by_label('Notas')).to_have_value('Desde el móvil')
    btn(phone,'Opciones de biblioteca').click()
    btn(phone,'Cerrar sesión').click()
    expect(phone.get_by_text('Tu biblioteca está vacía')).to_be_visible()
    login(phone,'dos')
    expect(phone.locator('dialog')).to_have_count(0)
    expect(phone.get_by_text('Tu biblioteca está vacía')).to_be_visible()
    btn(phone,'Opciones de biblioteca').click()
    expect(phone.get_by_text('dos@example.com')).to_be_visible()
    btn(phone,'Cerrar sesión').click()
    btn(phone,'Opciones de biblioteca').click()
    btn(phone,'Iniciar sesión').click()
    phone.wait_for_timeout(250)
    phone.screenshot(path='.test-results/login.png')
    btn(phone,'Olvidé mi contraseña').click()
    phone.get_by_label('Correo electrónico').fill('uno@example.com')
    btn(phone,'Enviar enlace').click()
    expect(phone.get_by_text('Revisa tu correo',exact=False)).to_be_visible()
    phone.goto(base + '?code=fixture')
    expect(phone.get_by_role('dialog',name='Cambiar contraseña')).to_be_visible()
    phone.get_by_label('Contraseña',exact=True).fill('example23456')
    btn(phone,'Cambiar contraseña').click()
    expect(phone.locator('h1')).to_have_text('Nube')
    assert '/auth/v1/user' in calls
    btn(phone,'Opciones de biblioteca').click()
    btn(phone,'Cerrar sesión').click()
    expect(phone.get_by_text('Tu biblioteca está vacía')).to_be_visible()
    for logout_status in [400,500]:
        login(phone,'dos')
        expect(phone.locator('dialog')).to_have_count(0)
        expect(phone.get_by_role('alert')).to_have_count(0)
        btn(phone,'Opciones de biblioteca').click()
        btn(phone,'Cerrar sesión').click()
        expect(phone.get_by_role('alert')).to_contain_text('Sesión cerrada en este navegador')
        expect(phone.get_by_text('Tu biblioteca está vacía')).to_be_visible()
    valid = dict(rows['uno']['games'][0],cover='')
    rows['dos'] = {'revision':'test','games':[{},valid],'profile':{},'schema_version':1}
    login(phone,'dos')
    expect(btn(phone,'Descargar datos originales')).to_be_visible()
    with phone.expect_download() as downloaded:
        btn(phone,'Descargar datos originales').click()
    assert __import__('json').loads(downloaded.value.path().read_bytes()) == rows['dos']
    expect(btn(phone,'Editar Super Mario Odyssey')).to_be_visible()
    rows['dos'] = {'revision':'legacy','games':[valid],'profile':{'name':'Anterior'},'schema_version':1}
    btn(phone,'Reintentar').click()
    expect(phone.locator('h1')).to_have_text('Anterior')
    rows['dos'] = {'revision':'broken','games':[{}],'profile':[], 'schema_version':2}
    phone.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(btn(phone,'Descargar datos originales')).to_be_visible()
    expect(phone.locator('h1')).to_have_text('Anterior')
    expect(btn(phone,'Editar Super Mario Odyssey')).to_be_visible()
    assert not errors, errors
    assert '/auth/v1/recover' in calls
    print('Account flows OK')
    browser.close()
