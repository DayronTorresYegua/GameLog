from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',headless=True)
    Path('.test-results').mkdir(exist_ok=True)
    for width in [1280,390]:
        page = browser.new_page(viewport={'width':width,'height':820},locale='es-ES')
        page.on('pageerror', lambda e: print(e))
        page.goto(os.environ.get('GAMELOG_URL','http://127.0.0.1:5173/'),wait_until='networkidle')
        def btn(name):
            return page.get_by_role('button',name=name,exact=True)
        btn('Género').click()
        page.screenshot(path=f'.test-results/genres{width}.png')
        page.keyboard.press('Escape')
        btn('Añadir juego').click()
        query=page.get_by_role('textbox',name='Buscar juego')
        query.fill('pokemon')
        result=page.locator('.result').filter(has_text='Pokémon Esmeralda').first
        expect(result).to_be_visible(timeout=9000)
        expect(page.locator('.result').filter(has_text='Pokémon Rojo Fuego').first).to_be_visible()
        page.wait_for_timeout(1700)
        print(width,page.locator('.result').count(),page.locator('.result img').evaluate_all('imgs=>imgs.slice(0,6).map(i=>i.naturalWidth)'))
        page.screenshot(path=f'.test-results/search{width}.png')
        btn('Ver más resultados').click()
        expect(page.locator('.result').nth(60)).to_be_attached()
        query.fill('pokemon esmeralda')
        expect(page.locator('.result').first).to_contain_text('Pokémon Esmeralda')
        result.click()
        expect(page.locator('.auto-genre')).to_have_text('RPG')
        expect(page.locator('.fixed-info').first).to_have_text('Game Boy Advance')
        page.locator('dialog [type=submit]').click()
        expect(page.get_by_role('button',name='Editar Pokémon Esmeralda',exact=True)).to_be_visible()
        page.reload(wait_until='domcontentloaded')
        btn('Plataforma').click()
        btn('Game Boy Advance').click()
        btn('Género').click()
        btn('RPG').click()
        expect(page.locator('.game-title')).to_have_text('Pokémon Esmeralda')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.close()
    browser.close()
