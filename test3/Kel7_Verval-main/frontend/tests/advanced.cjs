/* Development-only checks. Requires Playwright and a static server on port 8080. */
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({headless:true,...(process.env.KLINIK_CHROMIUM_PATH?{executablePath:process.env.KLINIK_CHROMIUM_PATH}:{})});
  let passed=0, failures=[], errors=[];
  const check=(value,label)=>{if(value)passed++;else failures.push(label)};
  const page=await browser.newPage({viewport:{width:402,height:900}});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`)});
  const go=async route=>{await page.goto(`http://127.0.0.1:8080/${route}`);await page.locator('h1').waitFor();await page.evaluate(()=>Promise.all([...document.images].map(image=>image.decode().catch(()=>{}))))};
  try {
    await go('index.html');
    await page.locator('.how-register').click();
    check(await page.getByRole('status').isVisible(),'registration notice');
    check(!page.url().includes('/pages/'),'registration stays on page');
    await go('pages/rawat-jalan/index.html');
    await page.locator('input[name=poli]').first().focus();
    await page.keyboard.press('ArrowDown');
    check(await page.locator('input[name=poli]').nth(1).isChecked(),'keyboard selection');
    check(await page.evaluate(()=>document.activeElement?.matches('input[name=poli]:checked')),'focus after selection');
    check(await page.locator('button[type=submit]').isDisabled(),'unavailable poli disabled');
    await go('pages/aktivitas-medis/index.html');
    await page.locator('[name=subjective]').fill('Catatan uji fiktif');
    await page.setViewportSize({width:1440,height:900});
    check(await page.locator('[name=subjective]').inputValue()==='Catatan uji fiktif','viewport preserves form');
    await page.locator('[name=activity]').fill('');
    await page.locator('button[type=submit]').click();
    check(await page.getByRole('status').isVisible(),'draft validation feedback');
    check(!page.url().endsWith('selesai.html'),'validation prevents navigation');
    await page.locator('[name=activity]').fill('Pemeriksaan');
    await page.locator('button[type=submit]').click();
    await page.waitForURL('**/selesai.html');
    check((await page.locator('.success').innerText()).includes('Draf'),'draft remains draft');
    await page.reload();check(await page.locator('.success').count()===1,'refresh preserves transaction');
    const empty=await browser.newPage();
    for(const id of ['rawat-jalan','rawat-inap','igd','ruang-operasi','aktivitas-medis']){
      await empty.goto(`http://127.0.0.1:8080/pages/${id}/selesai.html`);
      check(await empty.getByText('Belum ada tindakan yang dikonfirmasi').isVisible(),`direct ${id}`);
    }
    await empty.close();
    const blocked=await browser.newPage();
    await blocked.addInitScript(()=>{Storage.prototype.setItem=function(){throw new Error('blocked')}});
    await blocked.goto('http://127.0.0.1:8080/pages/rawat-jalan/index.html');
    await blocked.locator('button[type=submit]').click();
    check(await blocked.getByText('Penyimpanan gagal.',{exact:false}).isVisible(),'storage failure feedback');
    check(await blocked.locator('button[type=submit]').isEnabled(),'retry enabled');
    await blocked.close();
    const dupe=await browser.newPage();
    await dupe.addInitScript(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(...args){if(args[0]==='salina:igd')original.call(this,'test:saveCount',String(Number(this.getItem('test:saveCount')||0)+1));return original.apply(this,args)}});
    await dupe.goto('http://127.0.0.1:8080/pages/igd/index.html');
    await dupe.locator('button[type=submit]').evaluate(button=>{button.click();button.click()});
    await dupe.waitForURL('**/selesai.html');
    check(await dupe.evaluate(()=>sessionStorage.getItem('test:saveCount'))==='1','double submit result');
    await dupe.close();
    for(const [width,height] of [[320,568],[360,640],[375,667],[390,844],[402,874],[414,896],[430,932],[768,1024],[820,1180],[1024,768],[1280,800],[1366,768],[1440,1024],[1920,1080],[2560,1440],[844,390]]){
      await page.setViewportSize({width,height});
      for(const path of ['index.html','pages/dashboard.html',...['rawat-jalan','rawat-inap','igd','ruang-operasi','aktivitas-medis'].flatMap(id=>[`pages/${id}/index.html`,`pages/${id}/selesai.html`])]){
        await go(path);
        const state=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,broken:[...document.images].some(i=>!i.complete||!i.naturalWidth),duplicateIds:(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return new Set(ids).size!==ids.length})()}));
        check(!state.overflow&&!state.broken&&!state.duplicateIds,`${width}x${height} ${path}`);
      }
    }
  } catch(e){failures.push(e.message)}
  if(errors.length)failures.push(...errors);
  console.log(JSON.stringify({passed,failed:failures.length,failures}));
  await browser.close();if(failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
