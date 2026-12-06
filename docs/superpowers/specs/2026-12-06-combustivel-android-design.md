# Combustível para Android: design

Data: 2026-12-06
Origem: artifact "Controle de Combustível"

## Intenção

O dono do projeto já usa o artifact "Controle de Combustível" para registrar abastecimentos e descobrir se algum posto entrega combustível ruim, comparando o km/L de cada posto com o dos outros. Agora ele quer o mesmo app instalado no seu Samsung (Android):

- com ícone na tela inicial, abrindo como app próprio, sem navegador;
- com o GPS funcionando de verdade, para reconhecer o posto pela localização;
- com os dados guardados no próprio celular.

## Objetivos

- Um `.apk` instalável direto no celular, sem passar pela Play Store.
- As mesmas telas e funções do artifact: Registrar, Painel, Postos e Histórico, com o mesmo visual (claro e escuro) e os mesmos cálculos.
- GPS pelo plugin nativo do Capacitor, pedindo a permissão de localização do Android.
- Dados salvos no armazenamento interno do app, que o sistema não apaga sozinho.
- Trazer o histórico que já existe no artifact, pelo CSV.
- Backup fácil: exportar o CSV como arquivo e compartilhar (WhatsApp, Drive, e-mail).

## Fora do escopo

- Publicar na Play Store.
- Sincronizar com a conta Claude ou com qualquer nuvem.
- Suporte a iPhone (o Capacitor permitiria no futuro, mas não agora).
- Funções novas além das que já existem no artifact, a não ser as de backup acima.

## O que seria um fracasso mesmo que "funcione"

- Perder dados: numa atualização do app, por limpeza do sistema, ou porque o app foi reinstalado com outra assinatura.
- O GPS não funcionar, ou pedir permissão de um jeito confuso.
- Cálculos diferentes dos do artifact para os mesmos dados.
- O app parecer um site dentro de uma moldura: barra de status errada, conteúdo atrás da barra de navegação, botão "voltar" do Android fechando o app de repente.

## Restrições

- O Mac hoje não tem Java nem Android SDK, e o Node instalado é o 18.
- O celular é um Samsung Android. Não temos o modelo exato, então o alvo é Android 7 (API 24) ou mais novo, que é o mínimo do Capacitor 6.
- Instalação por sideload: o dono precisa permitir "instalar apps desconhecidos" para o app usado para abrir o APK.

## Caminhos considerados

| Caminho | Como funciona | Prós | Contras |
|---|---|---|---|
| **A. APK com Capacitor (escolhido)** | O HTML atual é empacotado num app Android nativo, com plugins nativos | Reaproveita quase todo o código; GPS e armazenamento nativos; APK de verdade | Exige instalar JDK e Android SDK no Mac (cerca de 3 a 4 GB) |
| B. PWA instalável | O HTML é publicado num site HTTPS e instalado pelo Chrome | Mais rápido, nada para instalar no Mac | Os dados ficam no armazenamento do navegador, que pode ser apagado; o GPS depende do Chrome; não é nativo |
| C. Reescrever em Flutter ou React Native | App nativo escrito do zero | Nativo | Reescreve tudo sem ganhar nada em relação ao A |

O dono escolheu **A**.

## Decisões de como fazer

Todas as decisões abaixo foram tomadas pelo Claude. O dono escolheu o caminho A e deixou o resto em aberto.

1. **Capacitor 6**, porque funciona com o Node 18 que já está no Mac. O Capacitor 7 exigiria atualizar o Node para a versão 20. Junto com o Capacitor 6 vão o JDK 17 e o Android SDK (platform 34 e build-tools 34), todos instalados pelo Homebrew (`openjdk@17` e `android-commandlinetools`).
2. **Build local no Mac**, gerando o APK com o Gradle. A alternativa seria gerar o APK no GitHub (Actions), mas isso exigiria um repositório e uma conta configurada.
3. **Estrutura do projeto:** um app web simples, sem framework, num único `www/index.html` com o CSS e o JS de hoje. Os cálculos que hoje ficam no bloco `/*LOGIC*/` do artifact vão para `www/logic.js`, sem mudar nada, para poderem ser testados no Node.
4. **Armazenamento:**
   - Os abastecimentos ficam no `@capacitor/preferences` (SharedPreferences do Android), na chave `cc_fills_v1`, como um JSON com a lista inteira. Para centenas de registros isso é suficiente.
   - Também ficam lá os critérios (`cc_settings`) e o último combustível usado (`cc_lastfuel`).
   - O objeto `Store` passa a ler e gravar nesse armazenamento.
   - Sai o código do `claude.use('db')` e do `claude.use('user')`.
   - O texto de status no cabeçalho passa a mostrar "Salvo no celular".
5. **GPS:** `@capacitor/geolocation`, com alta precisão e o mesmo tempo limite de 12 segundos.
   - O app pede a permissão na primeira vez que você toca em "Usar minha localização".
   - Se você negar, aparece uma mensagem explicando como liberar nas configurações do Android.
   - O reconhecimento do posto continua o mesmo: o posto já registrado mais perto, a até 150 m.
6. **Links externos** (Google Maps e "Ver no mapa") abrem no app do Maps ou no navegador do sistema, pelo `@capacitor/app-launcher` ou pelo `window.open` com `_system`, nunca dentro do app.
7. **Backup e importação:**
   - "Exportar" grava um arquivo `combustivel-AAAA-MM-DD.csv` com o `@capacitor/filesystem` e abre o compartilhamento do Android (`@capacitor/share`). O texto continua aparecendo para copiar, como hoje.
   - "Importar" aceita colar o texto, como hoje, e também escolher um arquivo `.csv`.
   - O formato do CSV continua igual ao do artifact, para a migração funcionar direto.
   - Uma importação com linhas idênticas a registros que já existem (mesma data, posto, combustível, litros e valor) pula essas linhas, para não duplicar dados se você importar duas vezes.
8. **Integração com o Android:**
   - Barra de status com a cor do fundo, acompanhando o tema claro ou escuro (`@capacitor/status-bar`).
   - Margens seguras para o conteúdo não ficar atrás das barras do sistema.
   - O botão "voltar" do Android primeiro cancela uma edição, depois volta para a aba Registrar e, só se você já estiver nela, fecha o app (`@capacitor/app`).
9. **Identidade do app:**
   - Nome "Combustível", id `app.combustivel.controle`, versão 1.0.0.
   - O ícone é uma bomba de combustível simples na cor de destaque (#0f766e), gerado como ícone adaptativo.
10. **Assinatura:**
    - O APK é assinado com uma chave de release criada só para este app (`combustivel.keystore`).
    - As versões futuras precisam ser assinadas com a mesma chave, senão o Android não deixa atualizar e você teria que desinstalar, perdendo os dados.
    - Por isso a chave e a senha dela ficam guardadas junto com o projeto, e o dono é avisado para fazer backup delas.
11. **Testes:**
    - Testes no Node para `logic.js` (`analyze`, `stationStats`, `checkDraft`, `parseNum`, CSV e a regra que evita duplicar na importação), comparando com resultados calculados pelo código original do artifact.
    - Uma conferência da interface no navegador antes de gerar o APK.
    - O teste no aparelho fica com o dono, porque não há emulador nem celular conectado ao Mac. Se ele ativar a depuração USB, dá para instalar e ver os logs por `adb`.

## Deixado para quem for construir

- Detalhes do ícone e da tela de abertura.
- Os textos exatos das mensagens novas (permissão negada, backup salvo, linhas duplicadas puladas), em português e no tom do app atual.
- A organização interna dos arquivos JS, desde que `logic.js` continue testável no Node.

## Entregável

- Um `combustivel-1.0.0.apk` assinado, e o projeto que gera esse arquivo.
- Um passo a passo curto: como passar o APK para o celular, instalar, exportar o CSV no artifact e importar no app.
