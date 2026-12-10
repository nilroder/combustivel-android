# Combustível v2: design

Data: 2026-12-09
Base: app Combustível 1.0.0 (Capacitor 6, JS sem framework), já instalado no Samsung do dono e publicado em github.com/nilroder/combustivel-android.

## Intenção

O dono usa o app para registrar abastecimentos e descobrir se algum posto entrega combustível ruim. Agora ele quer:

- **um visual melhor e atual**;
- **relatórios prontos e mais inteligentes**, montados pelo app (ele não quer configurar nada);
- **mais de um carro**, cada um com o próprio histórico.

Ele aprovou as três telas de esboço (Painel por carro, "Álcool ou gasolina?", Comparar carros e resumo do ano) e deixou entrar os 8 relatórios listados abaixo.

O uso continua pessoal. Mais para frente, porém, o app pode ir para a Play Store. Por isso o dono escolheu reescrever com um framework moderno: quer algo "bom e atual" e uma base que aguente esse crescimento.

## Objetivos

- Reescrever o app com Ionic + React + TypeScript sobre o Capacitor, com visual novo, claro e escuro.
- Cadastro de vários carros, com histórico e relatórios por carro e uma visão "Todos".
- Uma aba Relatórios com os 8 relatórios abaixo, além do Painel novo.
- Manter tudo o que a v1 faz hoje, com os mesmos cálculos.
- Instalar por cima da v1 sem perder dados. Os abastecimentos que já existem vão para um carro inicial.
- Publicar o código no GitHub no final (mesmo repositório público), sem nenhuma chave, senha ou dado pessoal.

## Fora do escopo (agora)

- Publicar na Play Store. Não gerar AAB, política de privacidade nem ficha da loja. O design só não pode bloquear isso no futuro.
- Login, nuvem, sincronizar entre celulares, anúncios.
- iPhone.
- Lembretes de manutenção (troca de óleo etc.) e campo de hodômetro.

## O que seria um fracasso mesmo que "funcione"

- Perder ou duplicar abastecimentos ao atualizar da v1 para a v2, ou atribuí-los ao carro errado.
- Relatórios com números errados ou "inteligentes" demais com poucos dados (por exemplo, uma previsão com 2 abastecimentos apresentada como certeza).
- Alguma função da v1 sumir ou piorar: GPS reconhecendo o posto, aviso de valor digitado errado, importar e exportar CSV, botão voltar, tema escuro, aviso de dados corrompidos.
- O app ficar lento para abrir ou pesado no celular.
- Qualquer chave, senha, arquivo `keystore.properties`, APK ou dado pessoal ir parar no GitHub.

## Restrições

- O Mac usa o Node 22 (`node@22` do Homebrew, fora do PATH padrão), o JDK 17 e o Android SDK já instalados. Se a versão do Capacitor escolhida pedir um JDK ou SDK mais novo, instalar pelo Homebrew ou pelo `sdkmanager`.
- **Mesmo `appId` (`app.combustivel.controle`) e mesma chave de assinatura (`combustivel.keystore`)**, senão o Android não deixa atualizar por cima.
- `versionCode` maior que 1 (usar 2), `versionName` 2.0.0.
- O celular é um Samsung com Android 7 ou mais novo. Se a versão do Capacitor exigir um Android mínimo mais alto, isso precisa ser dito ao dono antes do build.
- Sem emulador nem celular ligado ao Mac. O teste no aparelho fica com o dono; a conferência visual é feita no navegador.

## Caminhos considerados

| Caminho | Prós | Contras |
|---|---|---|
| A. Evoluir o app atual (JS sem framework) | Menor risco e menos trabalho; reaproveita os testes | Visual "de app de loja" e crescimento futuro mais trabalhosos |
| B. A + biblioteca de gráficos | Gráficos interativos prontos | Mesmo teto do A no resto |
| **C. Reescrever com framework moderno (escolhido)** | Componentes prontos, visual atual e padronizado, base melhor para a Play Store | Mais trabalho; reabre riscos de bugs já corrigidos na v1 |

O Claude recomendou o A. O dono escolheu o **C**, pensando na Play Store no futuro e em ter algo bom e atual. O risco de perder dados é tratado pela migração automática (abaixo) e pelo backup em CSV que já existe.

## Decisões de como fazer

O dono decidiu o caminho C, os 8 relatórios, as três telas do esboço e a publicação no GitHub no final. O resto é decisão do Claude e está marcado como tal.

### 1. Base técnica (decisão do Claude)

- Ionic React + TypeScript + Vite, com o Capacitor na versão estável atual. Se a versão nova exigir um Android mínimo acima do 7, ficar no Capacitor 6.
- Plugins: os mesmos da v1 (preferences, geolocation, filesystem, share, status-bar, app, app-launcher), nas versões compatíveis.
- Testes com Vitest. A lógica de cálculo fica em módulos TypeScript puros, sem React, testáveis no Node.
- Gráficos: componentes SVG próprios em React (barras, linha e barras horizontais), com toque para ver o valor. É uma decisão do Claude: os gráficos pedidos são simples e assim o app fica leve. Uma biblioteca só entra se um gráfico ficar complexo demais.
- O código vanilla da v1 (`www/`) é substituído. `reference/artifact.html` continua no repositório como referência.

### 2. Dados e migração (decisão do Claude)

- O armazenamento continua no `@capacitor/preferences`, atrás de uma camada de repositório. Isso deixa trocar por SQLite no futuro sem mexer nas telas. Para centenas de abastecimentos por carro, o JSON é suficiente.
- Nova chave `cc_data_v2`, com `{schema: 2, cars: [...], fills: [...], activeCarId}`.
- **Carro:** `id`, `nome`, `ícone` (um emoji de uma lista curta) e `cor`, `combustíveis` que o carro aceita (Álcool, Gasolina, Gasolina Aditivada; padrão: todos, carro flex), `tanque` em litros (opcional) e `arquivado` (some das listas, mas o histórico fica).
- **Abastecimento:** os mesmos campos da v1, mais `carId`.
- **Migração na primeira abertura da v2:**
  - se `cc_data_v2` não existe e `cc_fills_v1` existe, cria o carro "Meu carro" e grava os abastecimentos nele;
  - `cc_fills_v1`, `cc_settings` e `cc_lastfuel` **não são apagados**, ficam como cópia de segurança;
  - a migração tem que funcionar se for interrompida no meio: só passa a valer depois que `cc_data_v2` foi gravado inteiro;
  - depois da migração, um aviso pede para o dono renomear o carro.
- Continuam as garantias da v1:
  - nada é gravado se a leitura falhou;
  - as gravações vão em fila, para duas ao mesmo tempo não se perderem;
  - dados corrompidos ganham uma cópia de segurança antes de qualquer coisa, com aviso na tela.
- Excluir um carro que tem abastecimentos exige confirmação, mostrando quantos registros serão apagados. A opção sugerida é arquivar.

### 3. Cálculos

- `analyze` (ciclos de tanque cheio a tanque cheio), `fuelStats`, `stationStats`, `nearestStation`, `checkDraft`, `parseNum` e o CSV são portados para TypeScript com o mesmo comportamento. Os testes da v1 são portados junto e têm que passar.
- Tudo é calculado **por carro**: os ciclos de um carro nunca se misturam com os de outro.
- A visão "Todos" soma gastos, litros e km. Ela não calcula um km/L misturado entre carros.
- Reconhecer o posto pelo GPS usa os postos de todos os carros, porque o posto é o mesmo.

### 4. Relatórios (o dono aprovou os 8; as fórmulas são decisão do Claude)

Regra geral: cada relatório tem um mínimo de dados. Abaixo dele, aparece uma frase como "Registre mais 2 tanques cheios para ver isto", nunca um número inventado. Os valores de mínimo e limite ficam em constantes, num lugar só.

| # | Relatório | Onde aparece | Como calcula | Mínimo |
|---|---|---|---|---|
| A | **Resumo do mês** | Painel | Gasto, litros e km do mês. Km/L e R$/km pelos ciclos válidos fechados no mês. Compara com o mês anterior e com a média dos últimos 6 meses que têm dados. | 1 abastecimento no mês; a comparação aparece se houver mês anterior |
| B | **Previsão** | Painel | Mês: gasto até hoje + (gasto diário médio dos últimos 90 dias × dias que faltam). Ano: mesma conta. Próximo abastecimento: mediana dos intervalos entre os últimos 6 abastecimentos, somada à data do último. | 4 abastecimentos em pelo menos 30 dias |
| C | **Álcool ou gasolina?** | Relatórios | Você digita os dois preços (vêm preenchidos com o último preço pago de cada um). Usa o km/L real do carro com cada combustível: ponto de troca = km/L álcool ÷ km/L gasolina. Mostra o R$/km de cada um, qual compensa e, se o tanque estiver cadastrado, a diferença num tanque cheio. | 1 ciclo válido de cada combustível; senão usa a regra dos 70% e avisa que é a regra genérica |
| D | **Alerta de consumo** | Painel (cartão amarelo) | Os 2 últimos ciclos válidos do mesmo combustível ficaram 12% ou mais abaixo da média dos ciclos anteriores desse combustível. O texto sugere checar pneus e manutenção e pode ser dispensado até o próximo ciclo. | 4 ciclos anteriores do mesmo combustível |
| E | **Evolução do preço do litro** | Relatórios | Linha do R$/L de cada abastecimento ao longo do tempo, uma cor por combustível. Filtro de 6 meses, 12 meses ou tudo. | 2 abastecimentos |
| F | **Ranking de postos** | Relatórios (substitui a aba Postos) | O que a aba Postos da v1 já mostra (km/L por posto, posto suspeito), mais o preço médio por litro de cada posto nos últimos 12 meses e o número de visitas. Ordena por preço ou por rendimento. | O mesmo da v1 para o rendimento; 1 visita para o preço |
| G | **Comparar carros** | Relatórios (só com 2 ou mais carros) | Por carro: R$/km, gasto total, km/L médio e litros, no período de 6 meses, 12 meses ou tudo. Barras horizontais. | 2 carros com dados no período |
| H | **Resumo anual compartilhável** | Relatórios | Para o ano escolhido e o carro escolhido (ou Todos): gasto, litros, km, km/L médio, mês mais caro, posto mais usado e o preço médio do litro. Botão "Compartilhar" gera uma imagem PNG e abre o compartilhamento do Android. | 1 abastecimento no ano |

### 5. Telas e navegação (as telas foram aprovadas pelo dono; a ordem é decisão do Claude)

- **Seletor de carro no topo** de Painel, Relatórios e Histórico. O carro escolhido fica salvo. Em Registrar, o carro aparece no formulário e vem preenchido com o carro ativo.
- Abas embaixo: **Registrar · Painel · Relatórios · Histórico · Ajustes**. O app abre em Registrar, como hoje, porque o uso principal é na bomba.
- **Registrar:** o mesmo fluxo da v1 (GPS, posto, combustível, litros, valor, km, tanque cheio, aviso de valor estranho). A lista de combustíveis mostra só os que o carro aceita.
- **Painel:** os relatórios A, B e D, mais os gráficos que a v1 já tem (km/L por tanque e gasto por mês).
- **Relatórios:** uma lista de cartões que abrem cada relatório (C, E, F, G, H).
- **Histórico:** a lista do carro ativo, com editar e excluir, como na v1.
- **Ajustes:** carros (adicionar, editar, arquivar, excluir), backup (exportar e importar CSV) e os critérios de posto suspeito da v1.
- Botão voltar do Android: fecha uma janela aberta, depois cancela a edição, depois volta para Registrar e, só se já estiver em Registrar, fecha o app.
- Visual (decisão do Claude): componentes Ionic com aparência Material, mantendo a cor de destaque da v1 (#0f766e) e as cores por combustível. Claro ou escuro conforme o sistema. Cartões com números grandes, como no esboço. A barra de status segue o tema. Ícone e tela de abertura iguais aos da v1.

### 6. CSV (decisão do Claude)

- O cabeçalho ganha uma coluna no final: `data,posto,combustivel,litros,valor,km,tanque_cheio,lat,lng,carro`.
- **Exportar:** todos os carros num arquivo só, com o nome do carro em cada linha.
- **Importar:**
  - aceita o CSV da v1 (sem a coluna `carro`), cujas linhas vão para o carro ativo;
  - um nome de carro que não existe cria o carro;
  - continua pulando duplicados, agora comparando também o carro.

### 7. GitHub (o dono pediu; o como é decisão do Claude)

- O trabalho é feito numa branch. No final, o Claude mostra o resultado ao dono, faz o merge em `main` e envia ao `origin` (repositório público já existente).
- O `.gitignore` cobre `*.keystore`, `*.jks`, `keystore.properties`, `local.properties`, `*.apk`, `*.aab`, saídas de build, `node_modules`, `.superpowers/` e `.DS_Store`.
- **Verificação antes do push**, que precisa sair limpa:
  - `git ls-files` sem chave, propriedades de assinatura ou APK;
  - uma busca no histórico novo pela senha da chave, por "storePassword", pelo link do artifact e pelos dados reais (nome do posto real, datas reais), sem nenhum resultado;
  - os testes usam só dados inventados.
- O README em português ganha a seção da v2 (carros, relatórios, como gerar o APK) e reforça que a chave nunca vai para o GitHub.

### 8. Decisões complementares (decisão do Claude, depois da revisão do documento)

- **Esboços aprovados:** estão em `docs/superpowers/specs/mockups/2026-12-09-v2-telas.html` (abrir no navegador). São referência de conteúdo e hierarquia, não de pixel.
- **Migração sem aparelho:**
  - testada por testes unitários com um armazenamento falso, e simulada no navegador antes do build;
  - o teste final é do dono, no Samsung, depois de exportar o CSV da v1.
  - Casos:
    - **`cc_fills_v1` corrompido:** não migra nada. Cria "Meu carro" vazio, guarda a cópia em `cc_fills_v1_corrupt` (se essa chave ainda não existir) e mostra o aviso de dados danificados, sugerindo importar o CSV.
    - **`cc_data_v2` já existe:** nunca é sobrescrito pelos dados da v1, nem depois de voltar para a v1 e atualizar de novo.
    - **`cc_data_v2` corrompido:** segue a regra de corrompidos da v1 (cópia de segurança e aviso) e não migra de novo da v1 sozinho.
- **WebView:** o build mira Chrome 89 ou mais novo, o mínimo do Ionic 8. O LEIA-ME orienta a atualizar o "Android System WebView" pela Play Store se o app abrir em branco.
- **Mínimos de dados:** sempre por carro. Em "Todos", contam os abastecimentos de todos os carros somados.
- **Previsão (B):**
  - o divisor é o período real coberto pelos dados quando ele for menor que 90 dias (no mínimo 30);
  - em "Todos", soma os gastos de todos os carros.
- **Alerta (D):**
  - "ciclos anteriores" são os até 10 ciclos válidos do mesmo combustível antes dos 2 últimos;
  - é calculado só por carro;
  - em "Todos", o Painel mostra os alertas de todos os carros, cada um com o nome do carro.
- **"Todos" no Painel:**
  - mostra gasto, litros, km e R$/km (soma dos gastos ÷ soma dos km dos ciclos válidos de cada carro);
  - não mostra km/L nem o gráfico de km/L por tanque.
- **Carros arquivados:**
  - saem do seletor e do Comparar carros;
  - continuam contando em "Todos", no resumo anual e no Histórico de "Todos", porque o gasto foi real.
- **CSV:**
  - o nome do carro é comparado sem diferenciar maiúsculas e acentos (`norm`), incluindo os arquivados, e um carro arquivado encontrado é reaproveitado;
  - um carro criado pela importação aceita todos os combustíveis e fica sem tanque cadastrado;
  - o duplicado é a chave da v1 (`fillKey`) mais o carro;
  - na exportação e na importação, o BOM e os separadores se comportam como na v1.
- **Imagem do resumo anual (H):** se gerar ou compartilhar a imagem falhar, o app compartilha o resumo como texto e avisa.
- **Git:**
  - a pasta já é um repositório git com o histórico da v1, restaurado do GitHub;
  - o histórico da v1 já foi conferido: nenhum APK, chave ou `local.properties` em nenhum commit;
  - a verificação antes do push cobre o histórico inteiro (`git log --all`), não só os commits novos;
  - nada de reescrever histórico.

## Deixado para quem for construir

- A organização das pastas e dos componentes React.
- Os textos exatos das mensagens novas, em português e no tom do app atual.
- Os detalhes visuais finos (espaçamentos, ícones das abas, animações), desde que o app continue leve.
- A lista de emojis e de cores para os carros.

## Entregável

- `combustivel-2.0.0.apk` assinado com a mesma chave, que instala por cima da v1 e preserva os dados.
- O código no GitHub, sem segredos.
- Um LEIA-ME atualizado: como atualizar do 1.0.0 para o 2.0.0 (recomendar exportar o CSV antes), como usar os carros e os relatórios.
