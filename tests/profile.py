from playwright.sync_api import sync_playwright, expect
import os
from pathlib import Path

Path('.test-results').mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    for width in [1440,390]:
        page = browser.new_page(locale='es-ES',has_touch=width < 500, viewport={'width': width, 'height': 850})
        page.add_init_script("""window.violations = []
          document.addEventListener('securitypolicyviolation',e => violations.push(e.effectiveDirective))""")
        page.goto(os.environ.get('GAMELOG_URL','http://127.0.0.1:5173/'),wait_until='networkidle')
        page.set_default_timeout(5000)
        def click(name):
            page.get_by_role('button', name=name, exact=True).click()
        def shot(name):
            page.wait_for_timeout(240)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.screenshot(path=f'.test-results/{width}-{name}.png')
        expect(page.locator('.header-art img')).to_have_count(0)
        expect(page.get_by_text('Añadir fondo')).to_have_count(0)
        for area in ['.portrait', '.avatar-thumbnail']:
            expect(page.locator(area + ' .default-avatar svg')).to_be_visible()
        shot('plain')
        click('Opciones de biblioteca')
        page.locator('.profile .menu').get_by_text('Editar perfil').click()
        page.get_by_label('Nombre de usuario').fill('Jugador personalizado')
        expect(page.locator('.profile-picture .default-avatar')).to_have_text('J')
        page.locator('input[aria-label="Foto de perfil"]').set_input_files('public/covers/620.jpg')
        expect(page.locator('.profile-picture img')).to_have_attribute('src', __import__('re').compile('data:image/'))
        page.locator('input[aria-label="Fondo de la biblioteca"]').set_input_files('public/covers/1245620.jpg')
        expect(page.locator('.crop-background img')).to_be_visible()
        crops = {}
        for kind in ['avatar','background']:
            frame = page.locator('.crop-' + kind + ' .crop-frame')
            slider = page.locator('.crop-' + kind + ' input')
            slider.press('End')
            expect(slider).to_have_value('4')
            slider.press('PageDown')
            frame.scroll_into_view_if_needed()
            box = frame.bounding_box()
            x,y = box['x'] + box['width']/2, box['y'] + box['height']/2
            if width < 500:
                session = page.context.new_cdp_session(page)
                for event, points in [('touchStart',[{'x':x,'y':y}]),('touchMove',[{'x':x+33,'y':y-20}]),('touchEnd',[])]:
                    session.send('Input.dispatchTouchEvent', {'type':event, 'touchPoints':points})
                session.detach()
            else:
                page.mouse.move(x,y)
                page.mouse.down()
                page.mouse.move(x+33,y-20,steps=6)
                page.mouse.up()
            page.wait_for_timeout(120)
            crop = frame.locator('img').evaluate('el=>[el.style.objectPosition,el.style.transform]')
            assert crop[0] != '50% 50%' and crop[1] != 'scale(1)',crop
            crops[kind] = crop
            if kind == 'background':
                header = page.locator('.header-art').bounding_box()
                assert abs(box['width']/box['height']-header['width']/header['height']) < .03
        shot('editor')
        click('Guardar cambios')
        expect(page.locator('.header-art img')).to_have_count(1)
        assert not page.evaluate('violations')
        page.reload(wait_until='networkidle')
        expect(page.locator('.identity h1')).to_contain_text('Jugador personalizado')
        expect(page.locator('.header-art img')).to_have_count(1)
        for selector,kind in [('.portrait img','avatar'),('.avatar-thumbnail img','avatar'),('.header-art img','background')]:
            img = page.locator(selector)
            assert img.evaluate('el=>[el.style.objectPosition,el.style.transform]') == crops[kind]
        shot('custom')
        click('Editar perfil')
        click('Restablecer fondo')
        expect(page.locator('.crop-background input')).to_have_value('1')
        click('Cancelar')
        assert page.locator('.header-art img').evaluate('el=>el.style.objectPosition') == crops['background'][0]
        click('Editar perfil')
        click('Quitar fondo')
        click('Quitar foto')
        click('Guardar cambios')
        expect(page.locator('.header-art img')).to_have_count(0)
        page.reload(wait_until='networkidle')
        for area in ['.portrait', '.avatar-thumbnail']:
            expect(page.locator(area + ' .default-avatar')).to_have_text('J')
        page.close()
        print(width,'OK')
    browser.close()
