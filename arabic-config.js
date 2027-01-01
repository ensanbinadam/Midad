/* مداد العربي — SPDX-License-Identifier: GPL-3.0-only */
'use strict';
(() => {
 const choices=[{"code": "ar", "label": "العربية الفصحى"}, {"code": "ar-Gulf", "label": "العربية الخليجية"}, {"code": "ar-EG", "label": "العربية المصرية"}, {"code": "ar-Levantine", "label": "العربية الشامية"}, {"code": "ar-IQ", "label": "العربية العراقية"}, {"code": "ar-MA", "label": "العربية المغربية"}, {"code": "ar-DZ", "label": "العربية الجزائرية"}, {"code": "ar-TN", "label": "العربية التونسية"}, {"code": "ar-LY", "label": "العربية الليبية"}, {"code": "ar-SD", "label": "العربية السودانية"}, {"code": "ar-YE", "label": "العربية اليمنية"}, {"code": "ar-MR", "label": "العربية الموريتانية"}];
 const supported=new Map(choices.map(entry=>[entry.code,entry.label]));
 const model={file:'ar.tzf',bytes:MidadAssetManifest.model.bytes,sha256:MidadAssetManifest.model.sha256};
 globalThis.MidadI18n=Object.freeze({locale:'ar',t:value=>value});
 globalThis.MidadModels=Object.freeze({revision:MidadAssetManifest.revision,base:'',models:[model],count:choices.length,
  forLanguage:code=>supported.has(code)?model:undefined,label:code=>supported.get(code)||code,
  choices:()=>[choices.map(entry=>({...entry,model}))],rtl:code=>supported.has(code)});
})();
