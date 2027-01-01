const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('Arabic edition keeps its own storage keys, Arabic-only choices and published identity',()=>{
 const context=vm.createContext({});
 for(const file of ['storage.js','asset-manifest.js','arabic-config.js','recordings.js','document-store.js'])vm.runInContext(fs.readFileSync(require.resolve('../'+file),'utf8'),context);
 assert.equal(context.MidadStorage.KEY,'midad.documents.v1');assert.equal(context.MidadI18n.locale,'ar');
 assert.equal(context.MidadModels.count,12);assert.equal(context.MidadModels.forLanguage('en'),undefined);
 assert.ok(context.MidadModels.choices().flat().every(option=>option.code==='ar'||option.code.startsWith('ar-')));
 assert.equal(context.MidadRecordings.DB_NAME,'midad-arabic-recordings-v1');
 assert.equal(context.MidadDocuments.createStore({storage:null,indexedDB:null}).databaseName,'midad-arabic-documents-v1');
 const html=fs.readFileSync(require.resolve('../index.html'),'utf8');assert.doesNotMatch(html,/Midad Global|interfaceLanguage|model-catalog\.js/);
 assert.match(html,/https:\/\/t\.me\/K_S_A_SA/);assert.match(html,/lang="ar" dir="rtl"/);
});
