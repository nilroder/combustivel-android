# Combustível Android: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Empacotar o artifact "Controle de Combustível" num APK Android assinado, com GPS nativo, dados no armazenamento interno do app e backup por CSV.

**Architecture:** Um app web sem bundler em `www/`, servido pelo Capacitor 6. O código puro fica em `logic.js` (cálculos do artifact, sem mudar nada, mais o CSV, a importação e o botão voltar) e em `store.js` (persistência com adaptador injetável), ambos testados com `node --test`. O `platform.js` isola os plugins nativos e tem um modo navegador para conferência local. O `app.js` contém a interface portada do artifact.

**Tech Stack:** Capacitor 6 (`@capacitor/core|cli|android@^6`), plugins `@capacitor/preferences|geolocation|filesystem|share|status-bar|app|app-launcher@^6`, Node 18 (`node:test`), JDK 17, Android SDK platform 34 e build-tools 34.0.0, Gradle (wrapper do Capacitor), `sharp` (só para gerar o ícone).

**Spec:** `docs/superpowers/specs/2026-12-06-combustivel-android-design.md`

## Global Constraints

- Nome do app: "Combustível". Id: `app.combustivel.controle`. Versão `1.0.0` (versionCode 1).
- Capacitor `^6` em todos os pacotes `@capacitor/*`. Node 18. JDK 17. compileSdk e targetSdk 34.
- minSdk: o padrão do template do Capacitor 6 (22). O spec cita 24 como mínimo, mas o template aceita 22, que cobre mais aparelhos e não muda nada para o dono.
- Chaves de armazenamento: `cc_fills_v1` (JSON com a lista de abastecimentos), `cc_settings`, `cc_lastfuel`.
- Formato do CSV idêntico ao do artifact. Cabeçalho: `data,posto,combustivel,litros,valor,km,tanque_cheio,lat,lng`.
- Nome do arquivo exportado: `combustivel-AAAA-MM-DD.csv`.
- Textos da interface em português do Brasil, no tom do artifact. Cor de destaque `#0f766e` no tema claro e `#3db5a5` no escuro.
- O bloco `/*LOGIC*/…/*ENDLOGIC*/` do artifact é copiado sem mudar nenhum caractere.
- Sem chamadas a `window.claude`. Sem rede: o app funciona offline.
- O status no cabeçalho mostra "Salvo no celular".
- Raio de reconhecimento do posto pelo GPS: 150 m. Tempo limite do GPS: 12000 ms, com alta precisão.
- Links externos sempre fora do app.

## Review Focus

1. **App fechado logo depois de salvar.** O registro precisa estar gravado. A mensagem "salvo" só aparece depois que a gravação no Preferences termina. Teste na Task 3: `save persists before resolving`.
2. **Dados corrompidos no armazenamento.** O app não pode travar nem apagar o texto original. Ele guarda uma cópia em `cc_fills_v1_corrupt` e começa vazio. Teste na Task 3: `corrupt storage is preserved and load returns []`.
3. **CSV do artifact com acentos, vírgulas e aspas no nome do posto** (`"Posto São João, Centro"`). Precisa chegar intacto. Teste na Task 2: `parseCSV keeps quoted station with comma and accents`.
4. **Botão voltar durante uma edição.** Cancela a edição em vez de fechar o app. Teste na Task 2: `backAction`.
5. **GPS negado, desligado ou sem sinal.** Mostra uma mensagem específica e o formulário continua funcionando. Teste na Task 4: `geoMessage covers denied, off and timeout`.

---

## Estrutura de arquivos

```
package.json                 scripts: test, serve, sync, build:apk
capacitor.config.json        appId, appName, webDir www
reference/artifact.html      HTML original do artifact (só referência)
www/index.html               marcação + CSS do artifact, carrega os 4 scripts
www/logic.js                 bloco LOGIC original + funções puras novas; UMD (window e module.exports)
www/store.js                 createStore(adapter)
www/platform.js              Platform: prefs, geo, links, share, status bar, back button
www/app.js                   interface portada do artifact
test/fixtures/artifact-logic.js   gerado do reference/artifact.html para os testes de paridade
test/logic.test.js
test/store.test.js
test/platform.test.js
scripts/extract-logic.js     gera o fixture a partir do artifact
scripts/make-icon.js         SVG para PNGs do ícone (sharp)
assets/icon.svg
android/                     gerado pelo `npx cap add android`, depois ajustado
android/keystore.properties  senha e alias da chave (fica fora do git)
combustivel.keystore         chave de release (fica fora do git)
LEIA-ME.md                   instalação e migração, em português
```

---

### Task 1: Projeto, cópia da lógica e testes de paridade

**Files:**
- Create: `package.json`, `.gitignore`, `capacitor.config.json`, `reference/artifact.html`, `www/logic.js`, `scripts/extract-logic.js`, `test/fixtures/artifact-logic.js`, `test/logic.test.js`

**Interfaces:**
- Produces: `www/logic.js`, que expõe em `window` (navegador) e em `module.exports` (Node) `FUELS, FUEL_VAR, DEFAULTS, norm, byDate, parseNum, analyze, sumC, cvOf, fuelStats, stationStats, monthly, distM, nearestStation, checkDraft`, com as mesmas assinaturas do artifact.

- [ ] **Step 1: Iniciar o git e criar o `package.json`**
  - `git init`.
  - `package.json` com `"private": true` e os scripts:
    - `"test": "node --test test/"`
    - `"serve": "python3 -m http.server 5173 -d www"`
    - `"sync": "npx cap sync android"`
    - `"build:apk": "cd android && ./gradlew assembleRelease"`
  - Ainda sem dependências.
  - `.gitignore`: `node_modules/`, `android/keystore.properties`, `*.keystore`, `android/app/build/`, `android/.gradle/`.

- [ ] **Step 2: Salvar o artifact original**
  Ler o artifact original com `read_artifact` e gravar o HTML, sem mudar nada, em `reference/artifact.html`.

- [ ] **Step 3: Criar `scripts/extract-logic.js`**
  O script lê `reference/artifact.html`, recorta o texto entre `/*LOGIC*/` e `/*ENDLOGIC*/` e grava `test/fixtures/artifact-logic.js` com esse texto mais a linha `module.exports={FUELS,DEFAULTS,norm,byDate,parseNum,analyze,sumC,cvOf,fuelStats,stationStats,monthly,distM,nearestStation,checkDraft};`.
  Rodar: `node scripts/extract-logic.js`. Esperado: o arquivo existe e `node -e "require('./test/fixtures/artifact-logic.js')"` termina sem erro.

- [ ] **Step 4: Escrever o teste de paridade, que deve falhar**
  Em `test/logic.test.js`, o fixture `SAMPLE` cobre:
  - 3 postos (`Posto A`, `posto a ` com espaço e caixa diferentes, `Posto B`, `Posto São João, Centro`);
  - Álcool e Gasolina;
  - um abastecimento parcial (`full:false`) no meio de um ciclo;
  - um registro com `km:0` fora do primeiro;
  - uma troca de combustível dentro de um ciclo;
  - pelo menos 4 ciclos válidos por posto de Álcool.

  Testes:
  - `logic.js matches artifact`: para `analyze(SAMPLE)`, `fuelStats(analyze(SAMPLE).cycles)`, `stationStats(a.fills,a.cycles)`, `monthly(SAMPLE)` e `checkDraft(SAMPLE, draft)`, usar `assert.deepStrictEqual(novo, original)`. Antes de comparar, converter `Set` em array.
  - `parseNum`: `parseNum('1.234,56')===1234.56`, `parseNum('R$ 198,90')===198.9`, `parseNum('42.5')===42.5`, `parseNum('')===null`, `parseNum('abc')===null`.

  Rodar: `npm test`. Esperado: FAIL, `Cannot find module '../www/logic.js'`.

- [ ] **Step 5: Criar `www/logic.js`**
  O conteúdo é o bloco LOGIC copiado sem mudanças, envolvido em uma IIFE UMD que no fim faz `Object.assign(typeof module!=='undefined'?module.exports:window, {...})`.

- [ ] **Step 6: Rodar `npm test`**. Esperado: PASS.

- [ ] **Step 7: Criar `capacitor.config.json` e fazer o commit**
  Conteúdo: `{"appId":"app.combustivel.controle","appName":"Combustível","webDir":"www"}`.
  Commit: `git add -A && git commit -m "chore: projeto e lógica do artifact com testes de paridade"`.

---

### Task 2: CSV, importação sem duplicar e botão voltar (funções puras)

**Files:**
- Modify: `www/logic.js` (adicionar depois do bloco copiado, sem tocar nele)
- Test: `test/logic.test.js`

**Interfaces:**
- Consumes: `FUELS, norm, parseNum, byDate` da Task 1.
- Produces (todas exportadas como na Task 1):
  - `toCSV(items: Fill[]) -> string`: mesmo resultado do `toCSV` do artifact, só que recebendo a lista por parâmetro.
  - `splitCSV(line: string) -> string[]`: copiado do artifact.
  - `parseCSV(text: string, existing: Fill[], makeId: () => string, now: number) -> {records: Fill[], bad: number, dup: number}`.
  - `fillKey(f) -> string`: `date|norm(station)|fuel|litres|total`.
  - `csvFileName(isoDate: string) -> string`.
  - `backAction(s: {editing: string|null, tab: string}) -> 'cancelEdit'|'toReg'|'exit'`.

- [ ] **Step 1: Escrever os testes, que devem falhar**
  - `toCSV header and quoting`:
    - a primeira linha é `data,posto,combustivel,litros,valor,km,tanque_cheio,lat,lng`;
    - um posto `Posto "X"` sai como `"Posto ""X"""`;
    - um registro com `full:false` sai com `nao`;
    - os registros saem ordenados por `byDate`.
  - `parseCSV round-trip`: `parseCSV(toCSV(SAMPLE), [], id, 0).records` mapeado para `fillKey` dá o mesmo conjunto que `SAMPLE.map(fillKey)`, e `bad===0`.
  - `parseCSV keeps quoted station with comma and accents`: a linha `2026-11-12,"Posto São João, Centro","Álcool",42.5,198.9,410,sim,,` vira o posto `Posto São João, Centro`, o combustível `Álcool` e `full===true`.
  - `parseCSV skips duplicates`:
    - importar o mesmo texto com `existing` igual ao resultado da primeira importação dá `records.length===0` e `dup===SAMPLE.length`;
    - duas linhas iguais no mesmo texto dão 1 registro e `dup===1`.
  - `parseCSV counts bad lines`: as linhas com data `12/11/2026`, combustível `Diesel` e litros `0` somam `bad===3`. A linha de cabeçalho não conta.
  - `parseCSV accepts fuel without accent`: `Alcool` vira `Álcool`, e `nao` ou `não` viram `full:false`.
  - `csvFileName`: `csvFileName('2026-12-06')==='combustivel-2026-12-06.csv'`.
  - `backAction`:
    - `{editing:'x',tab:'reg'}` dá `'cancelEdit'`;
    - `{editing:'x',tab:'his'}` dá `'cancelEdit'`;
    - `{editing:null,tab:'pan'}` dá `'toReg'`;
    - `{editing:null,tab:'reg'}` dá `'exit'`.

- [ ] **Step 2: Rodar `npm test`**. Esperado: FAIL, `toCSV is not a function`.

- [ ] **Step 3: Implementar as funções em `www/logic.js`**
  - `parseCSV` segue as regras de validação do `doImport` do artifact: data `^\d{4}-\d{2}-\d{2}$`, combustível casado por `norm`, litros e valor maiores que zero, `km` padrão 0, lat e lng opcionais, `full` falso quando bate com `/^(n|não|nao|0|false)/i`.
  - O `createdAt` de cada registro é `now + índice`.
  - A deduplicação usa um `Set` de `fillKey` iniciado com `existing` e alimentado a cada registro aceito.

- [ ] **Step 4: Rodar `npm test`**. Esperado: PASS, inclusive a paridade da Task 1.

- [ ] **Step 5: Commit** com a mensagem `feat: CSV, importação sem duplicar e regra do botão voltar`.

---

### Task 3: Persistência (`store.js`)

**Files:**
- Create: `www/store.js`, `test/store.test.js`

**Interfaces:**
- Consumes: um adaptador `{get(key): Promise<string|null>, set(key, value: string): Promise<void>}`.
- Produces: `createStore(adapter)`, exportado em UMD como `createStore`, que devolve:
  - `load(): Promise<Fill[]>`
  - `save(fill): Promise<boolean>`: faz upsert por `id`
  - `del(id): Promise<boolean>`
  - `items(): Fill[]`: a lista em memória
  - `getJSON(key, fallback): Promise<any>`
  - `setJSON(key, value): Promise<void>`

  Os abastecimentos ficam na chave `cc_fills_v1`. Se o adaptador lançar um erro, `save` e `del` devolvem `false` e a lista em memória não muda.

- [ ] **Step 1: Escrever os testes, que devem falhar.** Todos usam um adaptador em memória (`Map`).
  - `save persists before resolving`: depois de `await s.save(f)`, a chave `cc_fills_v1` do adaptador já contém `f`, e `createStore(sameAdapter).load()` devolve `[f]`.
  - `save upserts by id`: salvar duas vezes o mesmo `id` com `total` diferente deixa 1 item, com o total novo.
  - `del removes`.
  - `adapter failure keeps memory unchanged`: com `set` lançando erro, `save` devolve `false` e `items()` continua igual.
  - `corrupt storage is preserved and load returns []`: com `cc_fills_v1 = '{oops'`, `load()` devolve `[]`, `cc_fills_v1_corrupt === '{oops'`, e `cc_fills_v1` só é sobrescrito no próximo `save`.
  - `getJSON fallback`: com a chave ausente ou JSON inválido, devolve o `fallback`.

- [ ] **Step 2: Rodar `npm test`**. Esperado: FAIL.

- [ ] **Step 3: Implementar `www/store.js`.** Para gravar, primeiro monta a lista nova, depois chama `await adapter.set(...)` e só então troca a lista em memória.

- [ ] **Step 4: Rodar `npm test`**. Esperado: PASS.

- [ ] **Step 5: Commit** com a mensagem `feat: store com adaptador e proteção contra dados corrompidos`.

---

### Task 4: Camada de plataforma (`platform.js`)

**Files:**
- Create: `www/platform.js`, `test/platform.test.js`
- Modify: `package.json` (dependências)

**Interfaces:**
- Consumes: `window.Capacitor` e `Capacitor.Plugins.{Preferences, Geolocation, Filesystem, Share, StatusBar, App, AppLauncher}`. Sem bundler: o bridge nativo expõe esses objetos.
- Produces: o objeto global `Platform` com:
  - `isNative: boolean`
  - `prefsAdapter`: o adaptador da Task 3. No nativo usa `Preferences.get/set`. No navegador usa `localStorage`.
  - `getPosition() -> Promise<{ok:true, lat, lng, acc} | {ok:false, reason:'denied'|'off'|'timeout'|'unavailable'}>`
  - `openExternal(url) -> Promise<void>`
  - `shareCSV(fileName, text) -> Promise<{ok:boolean, reason?:string}>`
  - `applyStatusBar(isDark: boolean) -> Promise<void>`
  - `onBack(handler: () => void)` e `exitApp()`

  A função pura `geoMessage(reason) -> string` também é exportada em UMD para o teste.

- [ ] **Step 1: Instalar as dependências**
  `npm i @capacitor/core@^6 @capacitor/android@^6 @capacitor/preferences@^6 @capacitor/geolocation@^6 @capacitor/filesystem@^6 @capacitor/share@^6 @capacitor/status-bar@^6 @capacitor/app@^6 @capacitor/app-launcher@^6 && npm i -D @capacitor/cli@^6`.
  Esperado: as versões instaladas começam com 6.

- [ ] **Step 2: Escrever o teste, que deve falhar**
  `geoMessage covers denied, off and timeout`:
  - `geoMessage('denied')` contém `Configurações` e `Localização`;
  - `geoMessage('off')` contém `GPS`;
  - `geoMessage('timeout')` contém `sinal`;
  - todas as mensagens terminam convidando a digitar ou escolher o posto na lista.

- [ ] **Step 3: Implementar `www/platform.js`**
  - `getPosition` no nativo:
    - chama `checkPermissions`, depois `requestPermissions` quando o estado não é `granted`. Se o estado for `denied`, devolve `denied`;
    - depois chama `getCurrentPosition({enableHighAccuracy:true, timeout:12000, maximumAge:30000})`;
    - erros que citam location services ou disabled viram `off`, e timeout vira `timeout`.
  - `getPosition` no navegador usa `navigator.geolocation`, com códigos 1 = denied, 3 = timeout e o resto = unavailable.
  - `shareCSV` no nativo grava com `Filesystem.writeFile({path:fileName, data:text, directory:'CACHE', encoding:'utf8'})` e chama `Share.share({title:'Backup Combustível', files:[uri]})`. Se o usuário cancelar, devolve `{ok:false, reason:'cancel'}` sem mensagem de erro. No navegador, baixa o arquivo por um `Blob` com `<a download>`.
  - `openExternal` no nativo usa `AppLauncher.openUrl({url})` e, se falhar, `window.open(url,'_system')`. No navegador usa `window.open(url,'_blank','noopener')`.
  - `applyStatusBar`:
    - no tema claro: `setStyle({style:'LIGHT'})`, que deixa os ícones escuros, e `setBackgroundColor({color:'#f4f6f4'})`;
    - no tema escuro: `style:'DARK'` e `#101412`;
    - não faz nada no navegador.
  - `onBack` registra `App.addListener('backButton', handler)`.

- [ ] **Step 4: Rodar `npm test`**. Esperado: PASS.

- [ ] **Step 5: Commit** com a mensagem `feat: camada de plataforma (GPS, armazenamento, compartilhar, voltar)`.

---

### Task 5: Interface portada (`index.html` e `app.js`) e conferência no navegador

**Files:**
- Create: `www/index.html`, `www/app.js`

**Interfaces:**
- Consumes: `logic.js` (Tasks 1 e 2), `createStore` (Task 3) e `Platform` (Task 4).
- Produces: o app web completo em `www/`.

- [ ] **Step 1: Criar `www/index.html`**
  - Copiar `<head>`, o CSS e a marcação do `reference/artifact.html`, sem os dois `<script>` inline.
  - No fim do body, carregar `logic.js`, `store.js`, `platform.js` e `app.js`, nessa ordem.
  - O texto inicial de `#status` é `Carregando…`.
  - Na seção de importação (gerada pelo `renderHis`), adicionar `<input type="file" id="fImp" accept=".csv,text/csv,text/plain">`, com o rótulo "Escolher arquivo .csv".

- [ ] **Step 2: Criar `www/app.js` a partir do segundo `<script>` do artifact**, com estas mudanças, e só estas:
  - `Store` passa a ser `createStore(Platform.prefsAdapter)`.
  - `initStore` faz `await store.load()` e `setStatus('Salvo no celular')`. Os blocos `claude.use` saem.
  - `S.settings` e `S.fuel` passam a ser lidos com `store.getJSON` em vez de `localStorage`, e gravados com `setJSON`.
  - `onSave`, `btnDel2` e a importação usam `store.save` e `store.del`. Se o retorno for `false`, aparece `msg bad` com "Não consegui salvar no celular. Tente de novo." e o formulário fica como estava.
  - `useLocation` usa `Platform.getPosition()`:
    - se der certo, segue como no artifact;
    - se falhar, mostra `msg warn` com `geoMessage(reason)`.
  - Os links `#lnkMaps` e "Ver no mapa" passam a ter `data-ext`, e o clique chama `Platform.openExternal(href)` com `preventDefault`.
  - `toCSV()` e `doImport()` passam a usar as funções da Task 2. A importação mostra: "N importado(s), D repetido(s) pulado(s), B linha(s) ignorada(s)." Só aparecem as partes que não são zero.
  - Exportar:
    - mostra o texto, como hoje;
    - mostra um botão novo, "Salvar / compartilhar arquivo", que chama `Platform.shareCSV(csvFileName(todayISO()), toCSV(store.items()))`;
    - se der certo, mostra "Backup pronto.".
  - `#fImp`: quando um arquivo é escolhido, lê com `file.text()`, coloca o conteúdo em `#taImp` e chama `doImport()`.
  - Botão voltar:
    - `Platform.onBack(()=>{const a=backAction({editing:S.editing,tab:S.tab}); ...})`;
    - `cancelEdit` faz `resetForm` e `renderAll`;
    - `toReg` faz `setTab('reg')`;
    - `exit` chama `Platform.exitApp()`.
  - Status bar: `Platform.applyStatusBar(matchMedia('(prefers-color-scheme: dark)').matches)` na abertura e a cada `change` do `matchMedia`.
  - `S.items` continua existindo como espelho de `store.items()`. Ele é atualizado depois de cada `save`, `del` e `load`, para o resto do código portado funcionar sem mudanças.

- [ ] **Step 3: Conferir no navegador**
  Rodar `npm run serve` e abrir `http://localhost:5173` no navegador integrado, em viewport mobile. Conferir, nesta ordem:
  1. Um registro com tanque cheio aparece como "ponto de partida".
  2. Depois de mais 3 registros cheios, o Painel mostra o km/L.
  3. A aba Postos mostra os vereditos.
  4. Editar e excluir funcionam.
  5. Exportar mostra o texto e baixa `combustivel-<hoje>.csv`.
  6. Colar esse CSV em Importar resulta em "N repetido(s) pulado(s)" e nenhum item novo.
  7. Recarregar a página mantém os dados.
  8. Não há erros no console.

  Também conferir o tema escuro com `colorScheme: dark`.

- [ ] **Step 4: Rodar `npm test`**. Esperado: PASS, para confirmar que a lógica não mudou.

- [ ] **Step 5: Commit** com a mensagem `feat: interface do artifact rodando sobre store e plataforma`.

---

### Task 6: Ferramentas Android, projeto nativo, ícone, assinatura e APK

**Files:**
- Create: `android/` (via CLI), `assets/icon.svg`, `scripts/make-icon.js`, `combustivel.keystore`, `android/keystore.properties`
- Modify: `android/app/src/main/AndroidManifest.xml`, `android/app/build.gradle`, `android/app/src/main/res/values/colors.xml` ou o recurso de fundo do ícone, e os `mipmap-*`

**Interfaces:**
- Consumes: `www/` (Task 5) e as dependências (Task 4).
- Produces: `android/app/build/outputs/apk/release/app-release.apk`, copiado para `combustivel-1.0.0.apk` na raiz.

- [ ] **Step 1: Instalar as ferramentas**
  - `brew install openjdk@17` e `brew install --cask android-commandlinetools`.
  - Exportar no shell de build:
    - `JAVA_HOME=$(brew --prefix openjdk@17)/libexec/openjdk.jdk/Contents/Home`
    - `ANDROID_HOME=$(brew --prefix)/share/android-commandlinetools`
  - **Antes de aceitar as licenças do Android SDK, pedir a confirmação do dono no chat.** Aceitar termos exige um sim explícito.
  - Depois do sim: `yes | sdkmanager --licenses` e `sdkmanager "platforms;android-34" "build-tools;34.0.0" "platform-tools"`.
  - Esperado: `java -version` mostra 17 e `sdkmanager --list_installed` lista os três pacotes.

- [ ] **Step 2: Criar o projeto Android**
  - `npx cap add android && npx cap sync android`.
  - Esperado: existem `android/app/src/main/assets/public/index.html` e a pasta `android/gradlew`.
  - Gravar `sdk.dir=<ANDROID_HOME>` em `android/local.properties`. O `.gitignore` gerado pelo template já ignora esse arquivo.

- [ ] **Step 3: Adicionar as permissões no manifest**
  Incluir `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION` e `<uses-feature android:name="android.hardware.location.gps" android:required="false"/>`.

- [ ] **Step 4: Criar o ícone**
  - `assets/icon.svg`: uma bomba de combustível branca, simples e geométrica, sobre um quadrado `#0f766e`, ocupando a zona segura de 66% do ícone adaptativo.
  - `scripts/make-icon.js` usa o `sharp` (`npm i -D sharp`) para gerar `ic_launcher.png` e `ic_launcher_round.png` em mdpi 48, hdpi 72, xhdpi 96, xxhdpi 144 e xxxhdpi 192, e `ic_launcher_foreground.png` em 108, 162, 216, 324 e 432 em cada `mipmap-*`.
  - O fundo do ícone adaptativo passa a ser `#0f766e`, em `values/ic_launcher_background.xml`.
  - Esperado: rodar `node scripts/make-icon.js` sobrescreve os PNGs do template. Conferir abrindo o xxxhdpi com Read.

- [ ] **Step 5: Configurar a assinatura**
  - Gerar a senha com `openssl rand -base64 18`.
  - Criar a chave: `keytool -genkeypair -v -keystore combustivel.keystore -alias combustivel -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Combustivel"`, com storepass e keypass iguais a essa senha.
  - `android/keystore.properties` guarda `storeFile=../../combustivel.keystore`, `storePassword`, `keyAlias=combustivel` e `keyPassword`.
  - Em `android/app/build.gradle`:
    - ler esse arquivo e criar `signingConfigs.release`;
    - usar esse signing config em `buildTypes.release`;
    - `versionCode 1` e `versionName "1.0.0"`;
    - `minifyEnabled false`.
  - A senha não aparece no chat. Ela fica só no arquivo.

- [ ] **Step 6: Gerar o APK**
  - `npm run sync && npm run build:apk`.
  - Esperado: `BUILD SUCCESSFUL`.
  - Copiar o resultado para `combustivel-1.0.0.apk`.

- [ ] **Step 7: Verificar o APK**
  - `$ANDROID_HOME/build-tools/34.0.0/apksigner verify --print-certs combustivel-1.0.0.apk` mostra `CN=Combustivel` e nenhum erro.
  - `$ANDROID_HOME/build-tools/34.0.0/aapt2 dump badging combustivel-1.0.0.apk` mostra `package: name='app.combustivel.controle' versionCode='1' versionName='1.0.0'`, `application-label:'Combustível'`, as duas permissões de localização e `targetSdkVersion:'34'`.
  - `unzip -l` mostra `assets/public/logic.js`, `store.js`, `platform.js` e `app.js`.

- [ ] **Step 8: Commit** com a mensagem `build: projeto Android assinado e APK 1.0.0`. A chave e o `keystore.properties` ficam fora do commit, por causa do `.gitignore`.

---

### Task 7: Guia de instalação e migração

**Files:**
- Create: `LEIA-ME.md`

- [ ] **Step 1: Escrever o `LEIA-ME.md`** em português, curto, com:
  1. Como passar o `combustivel-1.0.0.apk` para o celular (Drive, WhatsApp para si mesmo ou cabo USB).
  2. Como permitir "Instalar apps desconhecidos" no Samsung: Configurações > Aplicativos > ⋮ > Acesso especial > Instalar apps desconhecidos, para o app usado para abrir o arquivo.
  3. Como instalar e abrir. O Play Protect pode avisar sobre um "app desconhecido"; tocar em "Instalar mesmo assim".
  4. Como migrar: no artifact, ir em Histórico > Exportar (CSV) > Copiar. No app, ir em Histórico > Importar e colar o texto ou escolher o arquivo.
  5. Na primeira vez em "Usar minha localização", escolher "Durante o uso do app".
  6. Backup: Histórico > Exportar > Salvar / compartilhar arquivo.
  7. **Guardar `combustivel.keystore` e `android/keystore.properties`.** Sem eles não dá para instalar versões novas por cima, e desinstalar apaga os dados.
  8. Como gerar um APK novo: `npm run sync && npm run build:apk`, com `JAVA_HOME` e `ANDROID_HOME` como na Task 6.

- [ ] **Step 2: Rodar `npm test` uma última vez** e conferir que existe `ls -la combustivel-1.0.0.apk`.

- [ ] **Step 3: Commit** com a mensagem `docs: guia de instalação e migração`.
