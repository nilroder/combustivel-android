const test=require('node:test'),assert=require('node:assert');
const {geoMessage}=require('../www/platform.js');
test('geoMessage covers denied, off and timeout',()=>{
  assert.ok(geoMessage('denied').includes('Configurações'));
  assert.ok(geoMessage('denied').includes('Localização'));
  assert.ok(geoMessage('off').includes('GPS'));
  assert.ok(geoMessage('timeout').includes('sinal'));
  for(const r of ['denied','off','timeout','unavailable'])
    assert.match(geoMessage(r),/(digite|escolha).*(lista|posto)|lista.*digite/i);
});
