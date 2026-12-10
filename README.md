# Combustível

App pessoal de controle de abastecimento para Android. Funciona totalmente offline e os dados ficam só no celular.

## Funcionalidades

- Vários carros, cada um com seu histórico
- 8 relatórios: Resumo do mês, Previsão, Álcool ou gasolina?, Alerta de consumo, Evolução do preço do litro, Ranking de postos, Comparar carros e Resumo anual compartilhável
- Reconhecimento do posto por GPS
- Veredito de posto suspeito, com base no consumo medido
- Backup e restauração em CSV

## Stack

Ionic React, TypeScript, Capacitor 8 e Vitest.

## Rodar no navegador

```bash
npm install
npm run dev
```

Em modo de desenvolvimento, abra `/?seed=demo` para carregar dados de demonstração.

Observação: o `.npmrc` ativa `legacy-peer-deps=true` por causa de um conflito de peer dependency do Vitest 4; `npm ci` e `npm install` funcionam sem flags extras.

## Testes

```bash
npm test
```

`npm run test:legacy` roda a referência de paridade da v1.

## Gerar o APK

Requisitos: JDK 21 e Android SDK 36.

```bash
npm run build && npm run sync && npm run build:apk
```

A assinatura exige o seu próprio `android/keystore.properties` e o seu keystore. Esses arquivos nunca são commitados (estão no `.gitignore`); guarde-os em lugar seguro.

## Estrutura

- `src/domain`: regras e cálculos puros (relatórios, limiares)
- `src/data`: modelos, armazenamento, importação e exportação
- `src/platform`: integração com o dispositivo (GPS, arquivos, compartilhamento)
- `src/ui`: telas e componentes
- `legacy/v1`: versão 1 e testes de referência

## Privacidade

O app não faz chamadas de rede por conta própria e não tem analytics (só os links do Maps que você toca abrem o navegador ou o Maps). Os dados existem apenas no aparelho.

## Instalação e atualização

Veja o [LEIA-ME.md](LEIA-ME.md).
