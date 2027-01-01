"""Backup regression, tab races and enforced headers against an isolated static build."""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.environ['GAMELOG_URL']
out = Path('.test-results')
out.mkdir(exist_ok=True)


def click(page, name):
    page.get_by_role('button', name=name, exact=True).first.click()


def manual(page, title):
    click(page, 'Añadir juego')
    page.get_by_label('Buscar juego').fill(title)
    click(page, 'Añadir manualmente')


def export(page, name):
    click(page, 'Opciones de biblioteca')
    with page.expect_download() as downloaded:
        click(page, 'Exportar biblioteca')
    path = out / name
    downloaded.value.save_as(path)
    return path


def restore(page, path):
    click(page, 'Opciones de biblioteca')
    with page.expect_file_chooser() as picker:
        click(page, 'Importar copia')
    picker.value.set_files(path)
    expect(page.locator('dialog')).to_be_visible()


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    context = browser.new_context(locale='es-ES')
    context.set_default_timeout(9000)
    context.add_init_script("""window.violations = []
      document.addEventListener('securitypolicyviolation', e => violations.push([e.effectiveDirective,e.blockedURI.slice(0,100),e.lineNumber,e.sourceFile]))
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('Blocked') } })
    """)
    context.route('https://images.launchbox-app.com/**', lambda route: route.fulfill(
        path='public/covers/620.jpg', content_type='image/jpeg'))
    a, b = context.new_page(), context.new_page()
    a.goto(base)
    click(a, 'Vista de cuadrícula')
    click(a, 'Añadir juego')
    a.get_by_label('Buscar juego').fill('Super Metroid')
    a.locator('.result strong').get_by_text('Super Metroid', exact=True).first.click()
    a.get_by_label('Notas').fill('Mis notas')
    a.get_by_label('Fecha de inicio').fill('2024-02-29')
    a.get_by_label('Fecha de fin').fill('2025-03-01')
    a.get_by_label('Puntuación').fill('9.5')
    click(a, 'Favorito')
    a.locator('dialog [type=submit]').click()
    expect(a.locator('.game')).to_have_count(1)
    expect(a.locator('.game img.cover')).to_have_count(1)
    original = export(a, 'metroid.json')
    payload = json.loads(original.read_bytes())
    saved = payload['games'][0]
    assert saved['title'] == 'Super Metroid' and saved['notes'] == 'Mis notas' and saved['favorite']
    assert saved['score'] == 9.5 and saved['startDate'] == '2024-02-29' and saved['endDate'] == '2025-03-01'
    b.goto(base)
    expect(b.locator('.game')).to_have_count(1)
    manual(b, 'Temporal')
    b.locator('dialog [type=submit]').click()
    expect(b.locator('.game')).to_have_count(2)
    restore(b, original)
    click(b, 'Reemplazar biblioteca')
    expect(b.locator('dialog')).to_have_count(0)
    b.reload()
    expect(b.locator('.game')).to_have_count(1)
    assert json.loads(export(b, 'restored.json').read_bytes()) == payload
    for page, title in [(a, 'Mí juego'), (b, 'Mi juego')]:
        manual(page, title)
    a.locator('dialog [type=submit]').click()
    expect(a.locator('.game')).to_have_count(2)
    b.locator('dialog [type=submit]').click()
    expect(b.get_by_role('alert')).to_contain_text('título')
    click(b, 'Cancelar')
    restore(b, original)
    manual(a, 'Tercero')
    a.locator('dialog [type=submit]').click()
    expect(a.locator('.game')).to_have_count(3)
    click(b, 'Reemplazar biblioteca')
    expect(b.get_by_role('alert')).to_contain_text('otra pestaña')
    expect(b.locator('.import-review')).to_contain_text('Tercero')
    b.reload()
    expect(b.locator('.game')).to_have_count(3)
    for page, name in [(a, 'Reciente'), (b, 'Borrador')]:
        click(page, 'Editar perfil')
        page.get_by_label('Nombre de usuario').fill(name)
    click(a, 'Guardar cambios')
    expect(a.locator('h1')).to_have_text('Reciente')
    click(b, 'Guardar cambios')
    expect(b.get_by_role('alert')).to_contain_text('otra pestaña')
    expect(b.get_by_label('Nombre de usuario')).to_have_value('Borrador')
    b.reload()
    expect(b.locator('h1')).to_have_text('Reciente')
    for page in [a, b]:
        assert not page.evaluate('violations'), page.evaluate('violations.slice(0,5)')
    if '--report' not in sys.argv:
        parent = context.new_page()
        parent.set_content(f'<iframe src="{base}"></iframe>')
        assert parent.frames[-1].url != base
    browser.close()
    print('Restauración, conflictos, preferencias y cabeceras OK')
