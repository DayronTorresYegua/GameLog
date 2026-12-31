"""Two isolated browsers against a simulated Supabase API. Run via vercel.py --accounts."""
import os
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

api = 'https://gamelog-test.invalid'
base = os.environ['GAMELOG_URL']
rows = {}
calls = []

def respond(route):
    req = route.request
    url = urlparse(req.url)
    params = parse_qs(url.query)
    path = url.path
    calls.append(path)
    if path == '/auth/v1/recover':
        assert params['redirect_to'] == [base]
        return route.fulfill(json={})
    if path == '/auth/v1/signup':
        assert params['redirect_to'] == [base]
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
        return route.fulfill(status=204)
    assert path == '/rest/v1/gamelog_libraries', path
    uid = req.headers['authorization'].split()[-1]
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
    page.get_by_label('Correo electrónico').fill(uid+'@example.com')
    page.get_by_label('Contraseña',exact=True).fill('example12345')
    page.locator('dialog [type=submit]').click()

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',headless=True)
    errors = []
    def new_page(width):
        page = browser.new_page(viewport={'width':width,'height':820})
        page.set_default_timeout(6000)
        page.route(api+'/**',respond)
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(base,wait_until='networkidle')
        return page
    desktop = new_page(1320)
    phone = new_page(390)
    login(phone,'externo',True)
    expect(phone.get_by_role('alert')).to_contain_text('El servicio de correo de GameLog')
    btn(phone,'Cerrar').click()
    login(phone,'uno',True)
    expect(phone.get_by_text('Revisa tu correo',exact=False)).to_be_visible()
    btn(phone,'Cerrar').click()
    btn(desktop,'Explorar').click()
    btn(desktop,'Añadir Super Mario Odyssey').click()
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
    assert rows['uno']['profile']['avatar'].startswith('data:image/')
    btn(phone,'Editar Super Mario Odyssey').click()
    phone.get_by_label('Notas').fill('Desde el móvil')
    btn(phone,'Guardar cambios').click()
    expect(phone.locator('dialog')).to_have_count(0)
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
    assert not errors, errors
    assert '/auth/v1/recover' in calls
    print('Account flows OK')
    browser.close()
