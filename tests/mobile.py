"""Run from repo root after build. All remote requests are intercepted."""
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect
import json, mimetypes, os
from datetime import date

def row(key,kind,**data):
    return dict(id=key,source_id=key,kind=kind,data=data)

rows=[row("day","day",city="Porto",date=date.today().isoformat(),timezone="UTC"),
      row("rest","restaurant",name="Mesa",city="Porto",dinner=True),
      row("meta","info",trip=dict(default_currency="USD",default_timezone="UTC",origin_timezone="UTC"))]
rows[2]["source_id"]="travel-v1"
links=[]
readonly=os.getenv("SNAPSHOT")
snapshot=json.loads(Path(readonly).read_text()) if readonly else None
fail=False
errors=[]
base=os.getenv("BASE_PATH","/")
def intercept(route):
    global fail
    req=route.request
    u=urlparse(req.url)
    q=parse_qs(u.query)
    if u.hostname=="localhost":
        assert u.path.startswith(base)
        f=Path("dist")/(u.path[len(base):] or "index.html")
        if not f.is_file() or not f.resolve().is_relative_to(Path("dist").resolve()):
            return route.abort()
        return route.fulfill(path=f,content_type=mimetypes.guess_type(f)[0])
    if u.hostname=='api.frankfurter.dev':
        data=dict(rate=2,quote='USD',date='2025-01-01')
    elif u.path=="/auth/v1/token":
        data=dict(access_token='fixture',refresh_token='demo',token_type='bearer',expires_in=3600,user=dict(id='test',email='demo@example.invalid'))
    elif u.path=="/auth/v1/logout":
        data={}
    elif u.path=="/rest/v1/vac_trips":
        data=[dict(id="a",name="Demo"),dict(id="b",name="Otro")]
        if snapshot:data.append(dict(id="c",name="Catálogo"))
        if int(q.get("offset",[0])[0]):data=[]
    elif u.path in ("/rest/v1/vac_records","/rest/v1/vac_links"):
        kind=u.path.split('_')[-1]
        table=rows if kind=='records' else links
        if req.method=='GET':
            trip=q["trip_id"][0]
            if trip=='eq.c': table=snapshot[kind]
            elif trip=='eq.b': table=[]
            else: assert trip=='eq.a'
            if "kind" in q:table=[r for r in table if r['kind'] in q['kind'][0][4:-1].split(',')]
            if "relation" in q:table=[r for r in table if r['relation'] in q['relation'][0][4:-1].split(',')]
            offset=int(q.get('offset',[0])[0])
            data=table[offset:offset+55]
        elif req.method=='POST':
            body=req.post_data_json
            for record in body if isinstance(body,list) else [body]:
                assert record['trip_id']=='a'
                if kind=='links':
                    if record not in links:links.append(record)
                elif not any(r['id']==record['id'] for r in rows):rows.append(record)
            if fail:
                fail=False
                return route.fulfill(status=400,json={'message':'simulated loss'})
            data=[]
        else:
            assert q["trip_id"]==["eq.a"]
            r=next(r for r in rows if "eq."+r['id']==q['id'][0])
            if req.method=='PATCH': r.update(req.post_data_json)
            else:
                assert req.method=='DELETE'
                rows.remove(r)
            data=[r]
    else:return route.abort()
    route.fulfill(json=data,headers={'Access-Control-Allow-Origin':'*'})

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'))
    def login():
        p=browser.new_page(viewport={'width':int(os.getenv('WIDTH','375')),'height':812},is_mobile=True,has_touch=True)
        p.set_default_timeout(4000)
        p.route('**/*',intercept)
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.goto('https://localhost'+base)
        p.locator('[name=email]').fill('demo@example.invalid')
        p.locator('[name=password]').fill('example')
        p.locator('form button').click()
        return p
    p=login()
    p.get_by_label("Viaje",exact=True).wait_for()
    assert p.title()=="Travel Buddies"
    p.evaluate("""async () => {
        const manifest = document.querySelector('link[rel=manifest]').href
        const data = await (await fetch(manifest)).json()
        for (const key of ['start_url', 'scope', 'id']) {
            if (new URL(data[key], manifest).href !== location.href) throw Error(key)
        }
        const icons = [...document.querySelectorAll('link[rel~=icon], link[rel=apple-touch-icon]')]
        if (icons.length !== 6) throw Error('favicon')
        for (const size of [192, 512]) {
            for (const purpose of ['any', 'maskable']) {
                const item = data.icons.find(i => i.purpose === purpose && i.sizes === size+'x'+size)
                icons.push({href: new URL(item.src, manifest).href, size})
            }
        }
        for (const {href, size} of icons) {
            const img = new Image()
            // Playwright does not route requests ending in favicon.ico.
            img.src = href.endsWith("favicon.ico") ? href+"?test" : href
            await img.decode().catch(() => { throw Error(href) })
            if (size && (img.naturalWidth !== size || img.naturalHeight !== size)) throw Error(href)
        }
        await Promise.all([...document.images].map(img => img.decode()))
    }""")
    def click(label):p.get_by_role('button',name=label,exact=True).click()
    def select(label,value):p.get_by_label(label,exact=True).select_option(value)
    def fits():
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll("dialog")].every(d=>d.scrollWidth<=d.clientWidth+1)')
    def visible(text):p.get_by_text(text,exact=True).first.wait_for()
    def field(name,text):p.locator('[name='+name+']').fill(text)
    fits()
    select('Viaje','a')
    click('Itinerario')
    p.locator('.dayhead').first.click()
    click('Añadir a Noche')
    fits()
    p.locator('dialog .card').first.click()
    field('start','18:30')
    fail=True
    click('Añadir al itinerario')
    click('Reintentar')
    visible('18:30')
    assert len(links)==2 and len(rows)==4
    click('Editar elemento')
    p.locator('dialog select').select_option('morning')
    field('notes','Cambio')
    field('start','09:00')
    p.context.set_offline(True)
    p.wait_for_function('!navigator.onLine')
    click('Guardar cambios')
    p.get_by_text('Reintentar',exact=True).first.wait_for()
    p.context.set_offline(False)
    p.wait_for_function('navigator.onLine')
    p.locator('dialog').get_by_text('Reintentar').click()
    p.locator('.morning').get_by_text('Cambio').wait_for()
    click('Bibliotecas')
    click('Nuevo')
    field('name','Terraza')
    field('city','Porto')
    click('Guardar ficha')
    visible('Terraza')
    click('Itinerario')
    p.locator('.dayhead').first.click()
    click('Añadir a Mañana')
    p.get_by_text('Terraza',exact=True).click()
    click('Añadir al itinerario')
    expect(p.locator('.morning .slot')).to_have_count(2)
    p.get_by_role('button',name='Editar elemento').last.click()
    click('Subir')
    expect(p.locator('.slottext').first).to_contain_text('Terraza')
    p.get_by_role('button',name='Editar elemento').first.click()
    p.once('dialog',lambda dialog:dialog.accept())
    click('Quitar')
    expect(p.locator('.slot')).to_have_count(1)
    click('Budget')
    field('budget','200')
    click('Guardar')
    visible('200,00 €')
    click('Gasto')
    field('name','Cena')
    field('amount','40')
    click('Guardar gasto')
    visible('Cena')
    fits()
    click('Editar gasto')
    field('amount','30')
    click('Guardar gasto')
    visible('185,00 €')
    session=login()
    session.get_by_label('Viaje',exact=True).select_option('a')
    session.get_by_role('button',name='Budget').click()
    session.get_by_text('Cena',exact=True).wait_for()
    session.close()
    assert next(r for r in rows if r['kind']=='expense')['data']['rate']==2
    p.on('dialog',lambda dialog:dialog.accept())
    click('Eliminar gasto')
    visible('Sin gastos registrados.')
    select('Viaje','b')
    click('Bibliotecas')
    visible('0 resultados')
    if snapshot:
        select('Viaje','c')
        click('Itinerario')
        expect(p.locator('.dayhead')).to_have_count(14)
        count=0
        for day in p.locator('.dayhead').all():
            day.click()
            count+=p.locator('.slot').count()
            fits()
        assert count==83,count
        click('Bibliotecas')
        visible('66 resultados')
        fits()
        select('Categoría','activity')
        visible('36 resultados')
        p.locator('.card').first.click()
        fits()
        click('Cerrar')
    assert not errors,errors
    print('Mobile OK',bool(snapshot))
    browser.close()
