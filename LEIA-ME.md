# Combustível — instalação e migração

Guia para instalar o `combustivel-1.0.0.apk` num celular Samsung e trazer os dados do artifact.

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

1. Toque no arquivo `combustivel-1.0.0.apk` e depois em **Instalar**.
2. O Play Protect pode avisar sobre um "app desconhecido". Isso é normal, pois o app não vem da Play Store. Toque em **Instalar mesmo assim**. Se não aparecer, toque em **Mais detalhes** primeiro.
3. Se a instalação for bloqueada, o **Bloqueador automático** (One UI 6 ou mais novo) pode estar ativo. Desligue-o temporariamente em **Configurações > Segurança e privacidade > Bloqueador automático** (o nome pode variar conforme a versão), instale e ligue de novo.
4. Abra o **Combustível** pelo ícone na tela de apps.

## 4. Migrar os dados do artifact

1. No artifact, vá em **Histórico > Exportar (CSV) > Copiar**.
2. No app, vá em **Histórico**, no card **Seus dados**, e toque em **Importar**.
3. Cole o texto na caixa, ou toque em **Escolher arquivo .csv** se você tiver salvo um arquivo.
4. Toque em **Importar** para confirmar.

Dica: abra o artifact no próprio celular (app Claude) e copie lá; ou cole o texto copiado no WhatsApp/e-mail para você mesmo e copie de novo no celular. Se o artifact mostrava "Salvo só neste navegador", exporte nesse mesmo navegador.

Confira depois nas abas **Painel** e **Histórico** se os registros apareceram.

## 5. Localização

Na primeira vez que tocar em **📍 Usar minha localização** (aba **Registrar**), escolha **Durante o uso do app**. Quando o Android perguntar, deixe **Precisa** marcado (não **Aproximada**).

## 6. Backup

Faça backup de vez em quando: **Histórico > Exportar (CSV) > Salvar / compartilhar arquivo**, e guarde o arquivo no Drive ou mande para você mesmo. Para restaurar, use **Importar** como na seção 4.

## 7. Guarde a chave de assinatura

Guarde com cuidado, em um lugar seguro (por exemplo, uma cópia fora do computador):

- `combustivel.keystore`
- `android/keystore.properties` (contém a senha da chave; não compartilhe)

Sem esses dois arquivos não é possível instalar versões novas por cima da atual. Aí só resta desinstalar o app, e **desinstalar apaga todos os dados**. Por isso faça o backup (seção 6) antes.

## 8. Gerar um APK novo (opcional)

Precisa de Java 17 e do Android SDK. Na pasta do projeto:

```bash
export JAVA_HOME=$(brew --prefix openjdk@17)/libexec/openjdk.jdk/Contents/Home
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
npm run sync && npm run build:apk
```

Copie o resultado para o nome com a versão:

```bash
cp android/app/build/outputs/apk/release/app-release.apk combustivel-1.0.0.apk
```

Para uma versão nova, aumente `versionCode` e `versionName` em `android/app/build.gradle` antes de gerar, e use o novo número no nome do arquivo. O APK é assinado automaticamente com a chave descrita em `android/keystore.properties`.
