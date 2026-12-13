// Lab-only check (not in CI): run `npx wrangler pages dev . --binding SOURCES=sample --binding LAB_PASSCODE=correct-horse-battery-9` first (a throwaway local passcode), then node this file. The 4-box check for valueAt/valueGrade/valueLog.
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const p = await c.newPage(); const errs=[]; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8788/lab-signin'); await p.fill('#p', 'correct-horse-battery-9'); await p.click('button'); await p.waitForTimeout(3000);
  const ok = (n, v) => console.log((v ? 'ok   ' : 'FAIL ') + n);
  console.log('mode', await p.evaluate(() => store.mode));
  // scratch collection: 3 coins, one pre-lab value (no date)
  await p.evaluate(async () => {
    saveSettings({ spot: { gold: 4000, silver: 45, platinum: null, copper: null } });
    const b = { ...blankCoin(), status: 'owned', qty: 1 };
    await saveCoin({ ...b, id: 'se', typeId: 'silver-eagle', typeName: 'American Silver Eagle', metal: 'Silver', oz: '1', year: 2017, grade: 'MS-70', gradeMode: 'cert', service: 'PCGS', cert: '83197081', paid: '40' });
    await put('c_old', { ...b, id: 'old', typeId: 'morgan-dollar', typeName: 'Morgan Dollar', metal: 'Silver', oz: '0.77344', year: 1878, mint: 'CC', grade: 'XF-45', value: '300' }, true);
    await put('c_g', { ...b, id: 'g', typeId: 'lincoln-wheat', typeName: 'Lincoln Wheat Cent', year: 1950, grade: 'F-12' }, true);
  });
  const before = await p.evaluate(() => ({ n: allCoins().filter(c=>c.status!=='deleted').length, total: sum(ownedCoins(), c => (bestEach(c)||0)*qtyOf(c)) }));
  ok('new coin without a value has no history', await p.evaluate(() => !getCoin('se').valueLog && !getCoin('se').valueAt));
  // Use a PCGS value
  await p.evaluate(() => { LAB.checkValue.results.se = { sample:false, checkedAt: Date.now(), pcgs:{ status:'ok', value:86, grade:'MS70', name:'2017 $1', pcgsNo:'616691', link:'https://www.pcgs.com/', gradeDiffers:false }, numista:null }; go('coin-se'); });
  await p.waitForTimeout(500); await p.click('[data-act="labUse"]'); await p.waitForTimeout(400);
  let se = await p.evaluate(() => getCoin('se'));
  ok('Use: value 86, PCGS, dated, grade kept, one history line', se.value === '86' && se.valueFrom === 's:pcgs' && se.valueAt > 0 && se.valueGrade === 'MS-70' && se.valueLog.length === 1 && se.valueLog[0].value === '86');
  ok('coin page shows Value set + history fold', /Value set/.test(await p.textContent('main')) && /Value history \(1\)/.test(await p.textContent('main')));
  await p.click('#toast button'); await p.waitForTimeout(400);
  se = await p.evaluate(() => getCoin('se'));
  ok('Undo: value, date and history all back to before (no extra line)', se.value === '' && !se.valueLog && !se.valueAt);
  // own value via edit form
  await p.evaluate(() => { actions.edit({ dataset: { id: 'se', focus: 'value' } }); });
  await p.waitForTimeout(400); await p.fill('[data-f="value"]', '90'); await p.click('text=Save changes'); await p.waitForTimeout(600);
  se = await p.evaluate(() => getCoin('se'));
  ok('own value typed in Edit: dated, one line, source Mine', se.value === '90' && se.valueLog && se.valueLog.length === 1 && se.valueLog[0].from === '' );
  // pre-lab value: Date unknown, no reminder yet; a year on: reminder
  await p.evaluate(() => go('coin-old')); await p.waitForTimeout(300);
  ok('pre-lab value says Date unknown, no reminder yet', /Date unknown/.test(await p.textContent('main')) && !/over a year ago/.test(await p.textContent('main')));
  await p.evaluate(() => { localStorage.setItem('lab.start', String(Date.now() - 366*86400000)); render(); }); await p.waitForTimeout(300);
  ok('a year after the lab start: reminder shows', /Updated over a year ago/.test(await p.textContent('main')));
  await p.click('[data-act="labStillGood"]'); await p.waitForTimeout(300);
  ok('OK: dated now, value and history unchanged', await p.evaluate(() => { const c = getCoin('old'); return c.value === '300' && c.valueAt > Date.now() - 60000 && !c.valueLog; }) && !/over a year ago/.test(await p.textContent('main')));
  // regrade
  await p.evaluate(async () => { await saveCoin({ ...getCoin('se'), grade: 'MS-69' }); go('coin-se'); }); await p.waitForTimeout(300);
  ok('regrade: note shows, value kept', /Grade changed from MS-70/.test(await p.textContent('main')) && await p.evaluate(() => getCoin('se').value === '90'));
  await p.screenshot({ path: '/tmp/hist.png', fullPage: false });
  // edit/delete history line
  await p.click('.lab-vh-fold summary'); await p.click('[data-act="labLogEdit"]'); await p.fill('#labLogVal', '91'); await p.click('[data-act="labLogSave"]'); await p.waitForTimeout(300);
  ok('history line fixed, coin value unchanged', await p.evaluate(() => getCoin('se').valueLog[0].value === '91' && getCoin('se').value === '90'));
  await p.click('.lab-vh-fold summary').catch(()=>{}); await p.click('[data-act="labLogDel"]'); await p.waitForTimeout(300);
  ok('history line deleted', await p.evaluate(() => !getCoin('se').valueLog));
  await p.click('#toast button'); await p.waitForTimeout(300);
  ok('delete Undo brings it back', await p.evaluate(() => getCoin('se').valueLog && getCoin('se').valueLog.length === 1));
  // backup/restore round trip
  const r = await p.evaluate(async () => {
    const bk = JSON.parse(JSON.stringify(await buildBackup()));
    const keep = JSON.stringify(getCoin('se'));
    await put('c_se', { ...getCoin('se'), valueLog: undefined, valueAt: undefined, valueGrade: undefined }, true);
    restorePending = bk; await restoreAll('replace'); await new Promise(r => setTimeout(r, 800));
    const now = getCoin('se');
    return { same: JSON.stringify(now.valueLog) === JSON.stringify(JSON.parse(keep).valueLog) && now.valueAt === JSON.parse(keep).valueAt && now.valueGrade === JSON.parse(keep).valueGrade, dv: bk.dataVersion };
  });
  ok('backup + restore keep valueAt, valueGrade, valueLog (data version ' + r.dv + ')', r.same);
  const after = await p.evaluate(() => ({ n: allCoins().filter(c=>c.status!=='deleted').length }));
  ok('coin count same before/after (' + before.n + ' / ' + after.n + ')', before.n === after.n);
  ok('totals: history fields never change a value', await p.evaluate(() => { const c = getCoin('se'); return bestEach(c) === bestEach({ ...c, valueLog: undefined, valueAt: undefined, valueGrade: undefined }); }));
  ok('no page errors ' + errs.join('; '), !errs.length);
  await b.close();
})();
