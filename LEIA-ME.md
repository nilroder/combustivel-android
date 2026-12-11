# Combustível — instalação e atualização

Guia para instalar o `combustivel-2.0.1.apk` num celular Samsung, atualizar da versão 1.0.0 e trazer dados antigos.

## Novidades da 2.0.1

- Gráficos com valores muito próximos (ex.: preço do litro quase igual) não repetem mais o mesmo número no eixo.

## Novidades da 2.0.0

- **Vários carros:** cadastre cada carro e escolha qual está ativo; cada um tem seu histórico.
- **8 relatórios:** Resumo do mês, Previsão, Álcool ou gasolina?, Alerta de consumo, Evolução do preço do litro, Ranking de postos, Comparar carros e Resumo anual compartilhável.
- **Visual novo:** interface refeita com modo claro e escuro, painel e gráficos.
- Tudo da 1.0.0 continua: odômetro, localização para reconhecer o posto, backup em CSV.

## Atualizar da 1.0.0

1. **Antes de tudo, exporte o CSV** na versão antiga: **Histórico > Exportar (CSV) > Salvar / compartilhar arquivo**. Guarde o arquivo no Drive.
2. Instale o `combustivel-2.0.1.apk` **por cima** do app antigo (sem desinstalar). A assinatura é a mesma, então o Android atualiza e mantém os dados.
3. Ao abrir, os abastecimentos antigos aparecem no carro **Meu carro**. Para renomear, vá em **Ajustes**.
4. Se algo não aparecer, importe o CSV do passo 1 (seção 4).

**Nunca desinstale a 1.0.0 antes de atualizar:** desinstalar apaga todos os dados.

Se o app abrir em branco, atualize o **Android System WebView** (e o Google Chrome) na Play Store e abra de novo.

## 1. Passar o APK para o celular

Escolha um jeito:

- **Google Drive:** envie o arquivo pelo computador e abra o Drive no celular.
- **WhatsApp:** mande o arquivo para você mesmo e baixe no celular.
- **Cabo USB:** conecte o celular, escolha "Transferência de arquivos" e copie o APK para a pasta Download.

## 2. Permitir "Instalar apps desconhecidos"

O Android só instala APKs de fora da Play Store se você permitir, e a permissão é dada ao app que vai abrir o arquivo (Drive, WhatsApp ou Meus Arquivos).

1. Abra **Configurações > Aplicativos**.
2. Toque no menu **⋮** (canto superior direito) > **Acesso especial** > **Instalar apps desconhecidos**.
3. Toque no app que você usa para abrir o APK e ative **Permitir desta fonte**.

## 3. Instalar e abrir

1. Toque no arquivo `combustivel-2.0.1.apk` e depois em **Instalar**.
2. O Play Protect pode avisar sobre um "app desconhecido". Isso é normal, pois o app não vem da Play Store. Toque em **Instalar mesmo assim**. Se não aparecer, toque em **Mais detalhes** primeiro.
3. Se a instalação for bloqueada, o **Bloqueador automático** (One UI 6 ou mais novo) pode estar ativo. Desligue-o temporariamente em **Configurações > Segurança e privacidade > Bloqueador automático** (o nome pode variar conforme a versão), instale e ligue de novo.
4. Abra o **Combustível** pelo ícone na tela de apps.

## 4. Importar dados de um CSV

1. Na versão antiga (ou em outro aparelho), vá em **Histórico > Exportar (CSV) > Copiar** ou salve o arquivo.
2. No app, vá em **Ajustes > Backup** e toque em **Importar**.
3. Cole o texto na caixa, ou toque em **Escolher arquivo .csv** se você tiver salvo um arquivo.
4. Toque em **Importar** para confirmar.

Dica: cole o texto copiado no WhatsApp/e-mail para você mesmo e copie de novo no celular.

Confira depois nas abas **Painel** e **Histórico** se os registros apareceram.

## 5. Localização

Na primeira vez que tocar em **📍 Usar minha localização** (aba **Registrar**), escolha **Durante o uso do app**. Quando o Android perguntar, deixe **Precisa** marcado (não **Aproximada**).

## 6. Backup

Faça backup de vez em quando: **Ajustes > Backup > Exportar (CSV)**, e guarde o arquivo no Drive ou mande para você mesmo. Para restaurar, use **Importar** como na seção 4.

## 7. Guarde a chave de assinatura

Guarde com cuidado, em um lugar seguro (por exemplo, uma cópia fora do computador):

- `combustivel.keystore`
- `android/keystore.properties` (contém a senha da chave; não compartilhe)

Sem esses dois arquivos não é possível instalar versões novas por cima da atual. Aí só resta desinstalar o app, e **desinstalar apaga todos os dados**. Por isso faça o backup (seção 6) antes.

## 8. Gerar um APK novo (opcional)

Precisa de JDK 21, Node 22 ou mais novo e do Android SDK (plataforma 36, build-tools 36.0.0). O projeto usa Capacitor 8. Na pasta do projeto:

```bash
export JAVA_HOME=$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home
```

```bash
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
```

O `node` do sistema (versão 18) parou de iniciar depois que o Homebrew atualizou o `icu4c`. O build foi feito com o `node@22`:

```bash
export PATH="/opt/homebrew/opt/node@22/bin:$PATH"
```

(Rodar `brew reinstall node` também conserta o node do sistema.)

Depois gere o APK:

```bash
npm ci
npm run build && npm run sync && npm run build:apk
```

O `.npmrc` do projeto já ativa `legacy-peer-deps` (necessário por causa do Vitest 4).

Copie o resultado para o nome com a versão:

```bash
cp android/app/build/outputs/apk/release/app-release.apk combustivel-2.0.1.apk
```

Para uma versão nova, aumente `versionCode` e `versionName` em `android/app/build.gradle` (a 2.0.1 é `versionCode 3`) antes de gerar, e use o novo número no nome do arquivo. O APK é assinado automaticamente com a chave descrita em `android/keystore.properties`.
