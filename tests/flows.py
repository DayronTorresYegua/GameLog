"""Run with Playwright for Python and a local MyGameJourney server. Uses only isolated browser data."""
from pathlib import Path
import os
import json
import subprocess
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('GAMELOG_URL', 'http://127.0.0.1:5173/')
OUT = Path('.test-results')
OUT.mkdir(exist_ok=True)


def load_library(page):
    page.goto(BASE, wait_until='networkidle')
    expect(page.get_by_text('Tu biblioteca está vacía')).to_be_visible()
    games = json.loads(subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import { createExamples } from './tests/fixtures.js'; console.log(JSON.stringify(createExamples()))"
    ]))
    games.append(dict(games[0], id='old', title='Old', example=True))
    games[0]['example'] = False
    page.evaluate("""games => new Promise((resolve,reject) => {
        const req = indexedDB.open('gamelog')
        req.onsuccess = () => {
            const tx = req.result.transaction('games','readwrite')
            games.forEach(game => tx.objectStore('games').put(game))
            tx.oncomplete = () => { req.result.close(); resolve() }
            tx.onabort = () => reject(tx.error)
        }
    })""", games)
    page.reload(wait_until='networkidle')


def check_language(browser):
    for locale, width in [('fr-FR', 320), ('en-GB', 1366), ('es-MX', 390)]:
        page = browser.new_page(locale=locale, viewport={'width': width, 'height': 820})
        page.set_default_timeout(5000)
        page.goto(BASE, wait_until='networkidle')
        spanish = locale == 'es-MX'
        spanish_title = 'MyGameJourney · Organiza tu colección de videojuegos'
        expect(page).to_have_title(spanish_title if spanish else 'MyGameJourney · Video game tracker and backlog manager')
        expect(page.locator('html')).to_have_attribute('lang', 'es' if spanish else 'en')
        page.get_by_role('button', name='Opciones de biblioteca' if spanish else 'Library options').click()
        picker = page.get_by_label('Idioma' if spanish else 'Language')
        expect(picker.locator('option')).to_have_text(['Español', 'English'])
        expect(picker).to_have_value('es' if spanish else 'en')
        if spanish:
            picker.select_option('en')
            page.reload(wait_until='networkidle')
        else:
            page.keyboard.press('Escape')
        expect(page.get_by_text('Your library is empty')).to_be_visible()
        expect(page.locator('.tab').filter(has_text='Played').locator('.dot')).to_have_css('background-color', 'rgb(255, 145, 210)')
        expect(page.locator('.tab').filter(has_text='Completed').locator('.dot')).to_have_css('background-color', 'rgb(102, 167, 255)')
        page.get_by_label('Search my library').fill('Carpeta')
        page.get_by_role('button', name='Library options').click()
        page.get_by_label('Language').select_option('es')
        expect(page.get_by_label('Buscar en mi biblioteca')).to_have_value('Carpeta')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.reload(wait_until='networkidle')
        expect(page).to_have_title(spanish_title)
        page.get_by_role('button', name='Opciones de biblioteca').click()
        expect(page.get_by_label('Idioma')).to_have_value('es')
        page.close()
    print('Languages OK')


def check_app(browser, width, height):
    ctx = browser.new_context(viewport={'width': width, 'height': height}, locale='es-ES')
    page = ctx.new_page()
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    load_library(page)
    def snap(name):
        page.wait_for_timeout(225)
        page.screenshot(path=OUT / f'{width}-{name}.png')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    def click(text):
        page.get_by_role('button', name=text, exact=True).first.click()
    def ensure_count(n):
        expect(page.locator('.game')).to_have_count(n)
    def filter_tab(text):
        page.locator('.tab').filter(has_text=text).click()
    def search(text):
        page.get_by_label('Buscar en mi biblioteca').fill(text)
    def save():
        page.locator('dialog[open] [type=submit]').click()
        expect(page.locator('dialog[open]')).to_have_count(0)
    def field(name):
        role = 'textbox'
        if name in ['Plataforma', 'Estado', 'Género']:
            role = 'combobox'
        if name in ['Año', 'Puntuación']:
            role = 'spinbutton'
        return page.locator('dialog[open]').get_by_role(role, name=name, exact=True)
    ensure_count(24)
    snap('home')
    filter_tab('Jugando')
    ensure_count(5)
    click('Plataforma')
    click('PC')
    ensure_count(2)
    click('Género')
    click('RPG')
    ensure_count(2)
    search('elden')
    ensure_count(1)
    search('sin coincidencias')
    ensure_count(0)
    click('Limpiar filtros')
    ensure_count(24)
    click('Ordenar por · Última actividad')
    click('Puntuación')
    expect(page.locator('.shelf')).to_have_count(1)
    expect(page.locator('.shelf h2')).to_contain_text('Mis juegos')
    expect(page.locator('.shelf .status-btn .dot')).to_have_count(24)
    click('Vista de lista')
    expect(page.locator('.game-title').first).to_contain_text('Red Dead')
    snap('list')
    click('Vista de cuadrícula')
    click('Añadir juego')
    snap('search')
    field('Buscar juego').fill('Hollow Knight')
    expect(page.locator('.result').first).to_contain_text('En tu lista')
    field('Buscar juego').fill('Mario Odyssey')
    page.locator('.result').filter(has_text='Super Mario Odyssey').first.click()
    expect(page.locator('.fixed-info')).to_have_text(['Switch', '2017'])
    expect(page.locator('dialog select')).to_have_count(0)
    click('Estado · Por jugar')
    expect(page.locator('.editor-status .menu .dot')).to_have_count(6)
    snap('status-menu')
    page.locator('.editor-status .menu').get_by_text('Jugando').click()
    dates = page.locator('dialog input[type=date]')
    dates.first.fill('2024-02-29')
    dates.last.fill('2024-02-27')
    page.locator('dialog [type=submit]').click()
    expect(page.locator('dialog[open]')).to_have_count(1)
    dates.last.fill('2024-04-04')
    expect(page.get_by_text('Horas jugadas')).to_have_count(0)
    field('Puntuación').fill('9.5')
    field('Notas').fill('Recoger las últimas lunas')
    click('Favorito')
    snap('new')
    save()
    ensure_count(25)
    page.reload(wait_until='networkidle')
    expect(page.locator('.game-title').first).to_have_text('Super Mario Odyssey')
    click('Favoritos')
    expect(page.locator('.game-title').first).to_have_text('Super Mario Odyssey')
    click('Cambiar estado de Super Mario Odyssey')
    snap('state')
    click('Completado')
    expect(page.locator('.game-meta').first).to_contain_text('Completado')
    click('Editar Super Mario Odyssey')
    expect(dates.first).to_have_value('2024-02-29')
    expect(dates.last).to_have_value('2024-04-04')
    expect(field('Puntuación')).to_have_value('9.5')
    expect(field('Notas')).to_have_value('Recoger las últimas lunas')
    field('Notas').fill('Borrador')
    click('Quitar de la biblioteca')
    page.get_by_role('dialog', name='Quitar juego').get_by_role('button', name='Cancelar').click()
    expect(field('Notas')).to_have_value('Borrador')
    save()
    click('Estadísticas')
    snap('stats')
    click('Biblioteca')
    click('Editar Elden Ring')
    expect(field('Plataforma').locator('option')).to_have_text(['PC','PS4','PS5','Xbox One','Xbox Series X|S'])
    field('Plataforma').select_option('PS5')
    dates.last.fill('2023-08-09')
    field('Puntuación').fill('8.7')
    save()
    ensure_count(25)
    click('Añadir juego')
    field('Buscar juego').fill('Mi propio juego')
    click('Añadir manualmente')
    click('Estado · Por jugar')
    page.locator('.editor-status .menu').get_by_text('En pausa').click()
    expect(page.locator('.auto-genre')).to_have_text('Sin clasificar')
    page.locator('dialog input[type=file]').set_input_files('public/covers/620.jpg')
    expect(page.locator('dialog img.cover')).to_have_count(1)
    save()
    ensure_count(26)
    click('Cambiar estado de Mi propio juego')
    click('Jugado')
    expect(page.locator('.game-meta').first).to_contain_text('Jugado')
    click('Opciones de biblioteca')
    with page.expect_download() as downloaded:
        click('Exportar biblioteca')
    file = OUT / f'backup-{width}.json'
    downloaded.value.save_as(file)
    click('Opciones de Mi propio juego')
    click('Quitar de la biblioteca')
    click('Quitar juego')
    ensure_count(25)
    click('Opciones de biblioteca')
    with page.expect_file_chooser() as picker:
        click('Importar copia')
    picker.value.set_files(file)
    click('Reemplazar biblioteca')
    ensure_count(26)
    page.reload(wait_until='networkidle')
    ensure_count(26)
    snap('restored')
    filter_tab('Jugados')
    ensure_count(1)
    click('Editar Mi propio juego')
    expect(page.locator('.editor-status')).to_contain_text('Jugado')
    expect(dates.last).to_have_value('')
    click('Cancelar')
    click('Estadísticas')
    expect(page.locator('.bar').filter(has_text='Jugados').locator('strong')).to_have_text('1')
    click('Biblioteca')
    click('Editar Elden Ring')
    expect(field('Plataforma')).to_have_value('PS5')
    expect(dates.first).to_have_value('')
    expect(dates.last).to_have_value('2023-08-09')
    assert not errors, errors
    print(width, 'OK')
    ctx.close()


def check_conflict(browser):
    context = browser.new_context(locale='es-ES')
    page1, page2 = context.new_page(), context.new_page()
    load_library(page1)
    page2.goto(BASE, wait_until='networkidle')
    for page in [page1, page2]:
        page.get_by_role('button',name='Editar Elden Ring').click()
    for page, note in [(page2, 'nueva'), (page1, 'antigua')]:
        page.get_by_label('Notas').fill(note)
        page.get_by_role('button', name='Guardar cambios').click()
        if page == page2:
            expect(page.locator('dialog[open]')).to_have_count(0)
    expect(page1.get_by_role('alert')).to_contain_text('otra pestaña')
    page1.reload(wait_until='networkidle')
    page1.get_by_role('button',name='Editar Elden Ring').click()
    expect(page1.get_by_label('Notas')).to_have_value('nueva')
    context.close()
    print('Conflict OK')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        check_language(browser)
        for width, height in [(1366, 850), (390, 844)]:
            check_app(browser, width, height)
        check_conflict(browser)
        browser.close()
