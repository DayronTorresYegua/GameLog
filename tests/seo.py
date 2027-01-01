"""Verify the public HTML as served, without executing the application."""
import json
import os
from urllib.request import urlopen
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright, expect

base = os.environ['GAMELOG_URL']
site = 'https://mygamejourney.vercel.app/'
pages = {'': 'es', 'guia.html': 'es', 'guide.html': 'en'}
with urlopen(base + 'robots.txt') as response:
    assert 'Sitemap: ' + site + 'sitemap.xml' in response.read().decode()
with urlopen(base + 'sitemap.xml') as response:
    urls = ElementTree.parse(response).findall('{*}url/{*}loc')
    assert {node.text for node in urls} == {site + path for path in pages}

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(java_script_enabled=False, viewport={'width': 320, 'height': 820})
    for path, lang in pages.items():
        assert page.goto(base + path).status == 200
        expect(page.locator('html')).to_have_attribute('lang', lang)
        expect(page.locator('h1')).to_be_visible()
        assert 'MyGameJourney' in page.title()
        assert page.locator('meta[name=description]').get_attribute('content')
        expect(page.locator('link[rel=canonical]')).to_have_attribute('href', site + path)
        expect(page.locator('meta[property="og:image"]')).to_have_attribute('content', site + 'preview.png')
        if not path:
            data = json.loads(page.locator('script[type="application/ld+json"]').text_content())
            assert {item['@type'] for item in data['@graph']} == {'WebSite', 'WebApplication'}
            for guide in ('guia.html', 'guide.html'):
                expect(page.locator(f'a[href="/{guide}"]')).to_be_visible()
        else:
            for guide in ('guia.html', 'guide.html'):
                alternate = page.locator(f'link[hreflang="{pages[guide]}"]')
                expect(alternate).to_have_attribute('href', site + guide)
            expect(page.locator('a[href="/"]').first).to_be_visible()
    assert page.goto(base + 'preview.png').headers['content-type'] == 'image/png'
    browser.close()
print('Public SEO pages OK')
