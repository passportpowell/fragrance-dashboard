// Optional browser integration check; uses an existing Playwright install, no downloads.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),output=path.join(root, process.argv.includes('--preview') ? 'public-preview' : 'public');
const moduleArg=process.argv.indexOf('--playwright'),browserArg=process.argv.indexOf('--browser');
const playwright=require(moduleArg>=0?process.argv[moduleArg+1]:'playwright');
const config=JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8'));
const headers=Object.fromEntries(config.headers[0].headers.map(h=>[h.key,h.value]));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const checks=[];
const server=http.createServer((req,res)=>{
  try{
    let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(name==='/')name='/index.html';
    if(!path.extname(name))name+='.html';
    const file=path.resolve(output,'.'+name);
    if(!file.startsWith(output+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404,headers);res.end();return;}
    res.writeHead(200,{...headers,'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
    res.end(fs.readFileSync(file));
  }catch{res.writeHead(400,headers);res.end();}
});
(async()=>{
  let browser;
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  try{
    browser=await playwright.chromium.launch({headless:true,...(browserArg>=0?{executablePath:process.argv[browserArg+1]}:{})});
    const context=await browser.newContext({viewport:{width:1440,height:1000}});
    await context.route('https://fonts.googleapis.com/**',route=>route.abort());
    await context.route('https://fonts.gstatic.com/**',route=>route.abort());
    const page=await context.newPage(),errors=[],dialogs=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',async dialog=>{dialogs.push(dialog.message());await dialog.accept();});
    await page.goto(url+'/collection.html',{waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#boutiqueProductGrid [data-detail]').count(),20);
    const seasonFilter = page.locator('#vaultFilterSystem select[data-group="season"]');
    await seasonFilter.focus();
    await seasonFilter.selectOption('summer');
    assert.match(page.url(), /[?&]season=summer/);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.group), 'season');
    await page.getByRole('button', { name: 'Remove season filter summer' }).click();
    assert.equal(await seasonFilter.inputValue(), 'all');
    // Every bottle shows its own product photo; shelf photos are not published.
    const photos = await page.locator('#boutiqueProductGrid img').evaluateAll(images => images.map(image => image.getAttribute('src')));
    assert.equal(new Set(photos).size, 20);
    assert(photos.every(src => src.startsWith('assets/bottles/packshots/')));
    for (const src of photos) assert(fs.existsSync(path.join(output, src)), src);
    assert(!fs.existsSync(path.join(output, 'assets/bottles/cropped')));
    checks.push('catalog filters preserve focus, clear correctly and show 20 distinct product photos');

    await page.locator('#addFragranceBtn').click();
    await page.locator('#edit-name').fill('<img src=x onerror=alert(1)> QA');
    await page.locator('#edit-brand').fill('QA maker');
    await page.locator('#edit-bottleSize').fill('50');
    await page.locator('#edit-remainingMl').fill('40');
    await page.locator('#editorExtra summary').click();
    await page.locator('#edit-occasions').fill('gym');
    await page.locator('#edit-autumn').fill('80');
    await page.locator('#edit-photo').setInputFiles({name:'owner.jpg',mimeType:'image/jpeg',buffer:fs.readFileSync(path.join(root,'assets/bottles/cropped/after_effect_fa_paris.jpg'))});
    await page.locator('#editorError').filter({hasText:'Photo ready'}).waitFor();
    await page.locator('#addFragranceForm button[type=submit]').click();
    await page.locator('#addBottleModal').waitFor({state:'hidden'});
    assert.equal(await page.locator('#boutiqueProductGrid [data-detail]').count(),21);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'addFragranceBtn');
    const id=await page.evaluate(()=>collection.find(i=>i.brand==='QA maker').id);
    assert.deepEqual(await page.evaluate(id=>collection.find(i=>i.id===id).occasions,id),['Gym']);
    assert.equal(dialogs.length,0);
    checks.push('add/photo upload/unknown fields/HTML escaping/focus');
    await page.locator('[data-detail="'+id+'"]').click();
    await page.locator('#detailRemaining').fill('25');
    await page.locator('[data-save-volume="'+id+'"]').click();
    await page.locator('#detailModal').waitFor({state:'hidden'});
    await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(await page.evaluate(id=>collection.find(i=>i.id===id).remainingMl,id),25);
    checks.push('remaining volume persisted after reload');
    const promise=page.waitForEvent('download');await page.locator('#exportInventoryBtn').click();
    const download=await promise,backup=fs.readFileSync(await download.path());
    await page.locator('#importInventoryFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('null')});
    await page.locator('#importPreview').filter({hasText:'Import rejected'}).waitFor();
    assert.equal(await page.locator('#boutiqueProductGrid [data-detail]').count(),21);
    await page.locator('[data-detail="'+id+'"]').click();await page.locator('[data-delete="'+id+'"]').click();
    await page.locator('#detailModal').waitFor({state:'hidden'});
    assert.equal(await page.locator('#boutiqueProductGrid [data-detail]').count(),20);
    await page.locator('#importInventoryFile').setInputFiles({name:'restore.json',mimeType:'application/json',buffer:backup});
    await page.locator('#applyImportBtn').waitFor({state:'visible'});await page.locator('#applyImportBtn').click();
    await page.locator('#importPreview').filter({hasText:'Backup applied'}).waitFor();
    assert.equal(await page.locator('#boutiqueProductGrid [data-detail]').count(),21);
    checks.push('JSON export/rejected import/delete/restore');
    await page.locator('[data-detail="'+id+'"]').click();await page.locator('#modalCloseBtn').focus();await page.keyboard.press('Shift+Tab');
    assert(await page.evaluate(()=>document.getElementById('detailModal').contains(document.activeElement)));
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.detail),id);
    await page.locator('[data-detail="'+id+'"]').click();await page.locator('[data-edit="'+id+'"]').click();await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.detail),id);
    checks.push('dialog focus containment/Escape/return from nested editor');
    const second=await context.newPage();await second.goto(url+'/collection.html',{waitUntil:'domcontentloaded'});
    await page.locator('#addFragranceBtn').click();await page.locator('#edit-name').fill('Stale tab');await page.locator('#edit-brand').fill('Owner');
    await second.locator('#addFragranceBtn').click();await second.locator('#edit-name').fill('Other tab');await second.locator('#edit-brand').fill('Owner');await second.locator('#addFragranceForm button[type=submit]').click();await second.locator('#addBottleModal').waitFor({state:'hidden'});
    await page.locator('#addFragranceForm button[type=submit]').click();await page.locator('#editorError').filter({hasText:'Another tab changed'}).waitFor();
    assert(await page.evaluate(()=>collection.some(i=>i.name==='Other tab')));
    assert(!await page.evaluate(()=>collection.some(i=>i.name==='Stale tab')));
    await page.keyboard.press('Escape');await second.close();
    checks.push('stale-tab edit refused without overwriting other tab');
    await page.goto(url+'/index.html',{waitUntil:'domcontentloaded'});
    const firstBottle = await page.locator('#sotdTitle').innerText();
    assert.equal(await page.locator('#sotdOptionsRail [data-sotd]').count(), await page.evaluate(() => collection.length));
    await page.locator('#shelfCompareBtn').click();
    await page.locator('#sotdRefreshBtn').click();
    assert.notEqual(await page.locator('#sotdTitle').innerText(), firstBottle);
    assert.match(await page.locator('#shelfComparison').innerText(), new RegExp(firstBottle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert(await page.locator('#shelfPinnedImg').isVisible());
    assert.equal(await page.locator('#shelfPosition').innerText(), `2 / ${await page.evaluate(() => collection.length)}`);
    await page.locator('#shelfCompareBtn').click();
    assert(await page.locator('#shelfComparison').isHidden());
    const activeShelfChoice = page.locator('#sotdOptionsRail [aria-pressed="true"]');
    await activeShelfChoice.focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await activeShelfChoice.getAttribute('data-sotd'), await page.evaluate(() => document.activeElement.dataset.sotd));
    const beforeDrag = await page.locator('#shelfPosition').innerText();
    const panel = await page.locator('#shelfArtwork').boundingBox();
    await page.mouse.move(panel.x + panel.width * .7, panel.y + panel.height * .5);
    await page.mouse.down();
    await page.mouse.move(panel.x + panel.width * .35, panel.y + panel.height * .5, { steps: 3 });
    assert.match(await page.locator('#sotdImg').evaluate(image => image.style.transform), /translateX\(-/);
    await page.mouse.up();
    assert.notEqual(await page.locator('#shelfPosition').innerText(), beforeDrag);
    checks.push('shelf supports button, keyboard and swipe selection with side-by-side comparison');
    await page.locator('#shelfTodayBtn').click();
    await page.locator('#sotdOccasionSelect').selectOption('Gym');await page.locator('#sotdTimeSelect').selectOption('night');
    assert(await page.evaluate(()=>getInSeasonCandidates(sotdActiveSeason).every(c=>c.item.occasions.includes('Gym'))));
    checks.push('recommendation occasion/time controls');
    await page.goto(url+'/layering.html',{waitUntil:'domcontentloaded'});
    const eligible=await page.evaluate(()=>eligibleCuratedPairs().length);
    assert.equal(await page.locator('.duo-editorial-card').count(),eligible);
    assert.match(await page.locator('#layeringDuosContainer').innerText(), /Caution:/);
    assert.match(await page.locator('.page-head .lead').innerText(), /editorial estimates.*wear-tested/);
    await page.locator('#modeInteractiveStudioBtn').click();
    await page.locator('#baseFragranceSelect').selectOption('user-pp-navy-intense-0061');
    assert.equal(await page.locator('.companion-rank-card').count(),4);
    await page.locator('#baseFragranceSelect').selectOption('user-after-effect-fa-paris');
    assert.equal(await page.locator('.companion-rank-card').count(),6);
    assert(await page.locator('.companion-synergy-score').allTextContents().then(values=>values.every(value=>Number(value)>=90)));
    await page.locator('#pairingNotePartner').selectOption({index:0});await page.locator('#pairingNoteText').fill('Two sprays each, office');await page.locator('#pairingNoteForm button[type=submit]').click();
    await page.locator('#pairingNotesList .pairing-note-item').filter({hasText:'Two sprays each'}).waitFor();
    checks.push(eligible+' reviewed non-particle pairs, explicit cautions, minimum90, ranked companions and personal experiments');
    // Stale detail edits: a second tab's newer volume must not be overwritten by an older draft.
    await page.goto(url+'/collection.html',{waitUntil:'domcontentloaded'});
    const bottle=await page.evaluate(()=>collection.find(i=>i.bottleSize>5).id);
    const other=await context.newPage();await other.goto(url+'/collection.html',{waitUntil:'domcontentloaded'});
    await page.locator('[data-detail="'+bottle+'"]').first().click();await page.locator('#detailRemaining').fill('2');
    await other.locator('[data-detail="'+bottle+'"]').first().click();await other.locator('#detailRemaining').fill('4');await other.locator('[data-save-volume="'+bottle+'"]').click();await other.locator('#detailModal').waitFor({state:'hidden'});
    await page.locator('[data-save-volume="'+bottle+'"]').click();await page.locator('#detailModal .detail-conflict').waitFor();
    assert.equal(await page.evaluate(id=>collection.find(i=>i.id===id).remainingMl,bottle),4);
    assert.equal(await page.locator('#detailRemaining').inputValue(),'2');
    await page.locator('[data-save-volume="'+bottle+'"]').click();await page.locator('#detailModal').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem(Inventory.KEY)).overrides[id].remainingMl,bottle),2);
    await other.close();
    checks.push('stale volume save refused, latest shown, draft kept, explicit resave allowed');
    await page.locator('[data-detail="'+bottle+'"]').first().click();await page.locator('#detailWearMl').fill('0.5');await page.locator('[data-log-wear="'+bottle+'"]').click();
    await page.locator('#inventoryStatus .status-action-btn').click();
    await page.locator('#inventoryStatus').filter({hasText:'Wear undone'}).waitFor();
    assert.equal(await page.evaluate(id=>collection.find(i=>i.id===id).remainingMl,bottle),2);
    checks.push('adjustable wear estimate with undo');
    await page.goto(url+'/index.html',{waitUntil:'domcontentloaded'});
    await page.locator('#shelfTodayBtn').click();
    const top=await page.evaluate(()=>currentSotdFragranceId);
    await page.evaluate(id=>commitCollection(collection.map(i=>i.id===id?{...i,bottleSize:i.bottleSize??50,remainingMl:0}:i),'Emptied for test'),top);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#shelfTodayBtn').click();
    assert.notEqual(await page.evaluate(()=>currentSotdFragranceId),top);
    assert(await page.locator('#sotdReason').innerText().then(t=>/season \d+\/100/.test(t)));
    const option=page.locator('#sotdOptionsRail [data-sotd]').nth(1);const optionId=await option.getAttribute('data-sotd');await option.focus();await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.sotd),optionId);
    const animated = await page.locator('#sotdImg').evaluate(image => new Promise(resolve => {
      const deadline = performance.now() + 1500;
      const check = () => {
        const running = image.getAnimations().some(animation => animation.effect.getTiming().duration === 360);
        if (running || performance.now() >= deadline) resolve(running);
        else requestAnimationFrame(check);
      };
      check();
    }));
    assert(animated, 'Selecting a scent should animate its image');
    assert.equal(await page.locator('#sotdOptionsRail [data-sotd][aria-pressed="true"]').getAttribute('data-sotd'), optionId);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('#sotdOptionsRail [data-sotd]').first().click();
    assert.equal(await page.locator('#sotdImg').evaluate(async image => {
      await image.decode();
      return image.getAnimations().length;
    }), 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    checks.push('selection reveals the new bottle, with a still image under reduced motion');
    await page.evaluate(()=>{collection=[];refreshPage();});
    assert(await page.locator('#sotdInspectBtn').isDisabled());assert(await page.locator('#sotdRefreshBtn').isDisabled());
    checks.push('empty bottles skipped, ranking explained, option focus kept, unavailable actions disabled');
    await page.evaluate(()=>localStorage.removeItem(Inventory.KEY));
    for(const width of [320,375,390]){
      const mobile=await browser.newContext({viewport:{width,height:800},isMobile:true,hasTouch:true});await mobile.route('https://fonts.googleapis.com/**',r=>r.abort());await mobile.route('https://fonts.gstatic.com/**',r=>r.abort());const m=await mobile.newPage();
      for(const theme of ['light','dark']){await m.addInitScript(t=>localStorage.setItem('atelier_theme',t),theme);for(const file of ['index.html','collection.html','occasions.html','layering.html','guide.html']){await m.goto(url+'/'+file,{waitUntil:'domcontentloaded'});assert.equal(await m.evaluate(()=>innerWidth),width,file+' '+width+' '+theme+' layout viewport expanded');assert(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),file+' '+width+' '+theme+' overflow');}}
      await mobile.close();checks.push('touch emulation '+width+'px no overflow, both themes, all pages');
    }
    for(const size of [{width:1440,height:1000},{width:375,height:812}]){
      await page.setViewportSize(size);
      for(const theme of ['light','dark']){
        await page.evaluate(t=>localStorage.setItem('atelier_theme',t),theme);
        for(const file of ['index.html','collection.html','occasions.html','layering.html','guide.html']){
          await page.goto(url+'/'+file,{waitUntil:'domcontentloaded'});
          assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),file+' overflow');
          checks.push(file+' '+size.width+' '+theme);
        }
      }
    }
    await page.goto(url+'/collection.html',{waitUntil:'domcontentloaded'});await page.locator('#mobileMenuBtn').click();await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),'mobileMenuBtn');
    checks.push('mobile drawer Escape/focus return');

    await page.route('**/api/fragrance', async route => {
      const request = route.request().postDataJSON();
      assert.equal(request.query, request.action === 'lookup' ? 'Test perfume' : 'What should I wear to work?');
      await route.fulfill({ json: request.action === 'chat' ? { answer: 'Try a light citrus scent.' } : {
        profile: { name: 'Test perfume', brand: 'Test house', concentration: 'Eau de Parfum', top: ['Bergamot'] },
        photo: { url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Test.jpg/480px-Test.jpg', source: 'https://commons.wikimedia.org/wiki/File:Test.jpg', credit: 'CC BY 4.0' },
        sources: ['https://example.com/test-perfume']
      } });
    });
    await page.route('https://upload.wikimedia.org/**', route => route.fulfill({
      path: path.join(root, 'assets/bottles/cropped/after_effect_fa_paris.jpg'), contentType: 'image/jpeg'
    }));
    await page.locator('#addFragranceBtn').click();
    await page.locator('#lookupQuery').fill('Test perfume');
    await page.getByRole('button', { name: 'Find profile' }).click();
    await page.getByText('Profile and photo found.', { exact: false }).waitFor();
    assert.equal(await page.locator('#edit-top').inputValue(), 'Bergamot');
    assert.match(await page.locator('#editPhotoPreview').getAttribute('src'), /^https:\/\/upload\.wikimedia\.org/);
    await page.getByRole('button', { name: 'Save bottle' }).click();
    await page.locator('#addBottleModal').waitFor({ state: 'hidden' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Test perfume, Test house' }).click();
    assert.equal(await page.locator('#modalTopNotes').textContent(), 'Bergamot');
    await page.locator('#modalPhotoCredit').waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Ask about scents' }).click();
    await page.locator('#chatQuestion').fill('What should I wear to work?');
    await page.getByRole('button', { name: 'Send' }).click();
    await page.getByText('Try a light citrus scent.').waitFor();
    // The floating chat keeps its conversation and open state on another page.
    await page.goto(url + '/guide.html', { waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('#chatPanel').isVisible(), true);
    await page.locator('#chatLog').getByText('Try a light citrus scent.').waitFor();
    assert.equal(await page.locator('#main-content').evaluate(el => el.inert), false);
    await page.locator('#chatQuestion').focus();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#chatPanel').isHidden(), true);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'chatOpen');
    checks.push('phone lookup saves a sourced photo and notes across reload; floating chat persists across pages and returns focus');
    const response=await page.request.get(url+'/assets/bottles/user_photos/shelf_1_pp_row.jpg');assert.equal(response.status(),404);
    checks.push('source originals absent from output');
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({passed:checks.length,checks,pageErrors:errors,notes:['Fonts blocked for deterministic offline layout checks; fallback typography exercised.']},null,2));
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
