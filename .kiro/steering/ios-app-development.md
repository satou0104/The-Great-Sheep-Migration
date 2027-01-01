# iOSアプリ開発ノウハウ（Capacitor + Codemagic）

このドキュメントは「todo崩し」「左右」「日割りダイエット」アプリ開発で培ったノウハウをまとめたものです。

---

## ソースコード管理

- `www/` を編集したら必ずルート直下の同名ファイルにもコピーする（Codemagicが `cp index.html www/` で上書きするため）
- コピーコマンド例: `Copy-Item todo-kuzushi/www/app.js todo-kuzushi/app.js`
- `npx cap sync ios` で `www/` の内容が `ios/App/App/public/` に同期される（Windowsから実行可能）
- アイコンは `ios/App/App/Assets.xcassets/AppIcon.appiconset/` に配置、`Contents.json` に全サイズを登録する
- `Contents.json` は他アプリのものをそのまま流用できる

---

## Capacitorプロジェクト構成

- `package.json` で Capacitor 7系に統一（`@capacitor/cli`, `core`, `ios` すべて `^7.0.0`）
- `capacitor.config.json` の `webDir` 設定: `"www"`
- `www/` ディレクトリに `index.html`, `app.js`, `style.css` を配置
- ルートのファイルと `www/` のファイルを常に同期する
- `ios/App/App/public/` のファイルは `npx cap sync` で自動コピーされる
- Codemagicビルド時も `codemagic.yaml` でコピースクリプトを実行

---

## iOSデプロイメントターゲット

- Capacitor 7 は iOS 14以上が必要
- `ios/App/Podfile` で `platform :ios, '14.0'` に設定
- `ios/App/App.xcodeproj/project.pbxproj` の `IPHONEOS_DEPLOYMENT_TARGET` も `14.0` に変更（4箇所）

---

## アプリアイコン

- `Contents.json` に各サイズのアイコンファイル名を正しく記載する
  - iPhone用: 40, 58, 60, 80, 87, 120, 180px
  - iPad用: 20, 29, 40, 58, 76, 80, 152, 167px
  - ios-marketing用: 1024px

---

## Info.plist の設定

- `CFBundleDevelopmentRegion`: `ja`（日本語化、日付ピッカーの言語に影響）
- `CFBundleDisplayName`: アプリ表示名
- `GADApplicationIdentifier`: AdMobアプリID

---

## AdMob広告の実装

- `npm install @capacitor-community/admob@^7.0.3`（Capacitor 7に合わせる）
- `Podfile` に `pod 'CapacitorCommunityAdmob'` を追加
- `Info.plist` に `GADApplicationIdentifier` を追加
- `app.js` で `Capacitor.Plugins.AdMob` から初期化・`showBanner` 呼び出し
- 新規アプリは広告配信開始まで数時間〜数日かかる場合がある

---

## ローカル通知の実装

- `npm install @capacitor/local-notifications@^7.0.0`（バージョン指定が重要）
- 最新版（8.x）は Capacitor 8以上が必要なのでエラーになる
- `Podfile` に `pod 'CapacitorLocalNotifications'` を追加
- `Capacitor.Plugins.LocalNotifications` でアクセス
- `requestPermissions()` で通知許可を取得
- `schedule()` で `every: 'day'` の繰り返し通知を設定

---

## npx cap sync の重要性

- `npm install` の後は必ず `npx cap sync` を実行
- プラグインが `Podfile` に自動登録される
- `Found X Capacitor plugins` の表示でプラグイン検出を確認
- 検出されない場合は `npm install` が失敗している可能性あり

---

## Capacitorバージョン管理

- Capacitor本体とプラグインのメジャーバージョンを揃える（全て7系 or 全て8系）
- バージョン不一致は `npm install` で `ERESOLVE` エラーになる
- `@^7.0.0` のようにバージョン指定でインストール

---

## App Store Connect メタデータ

- プロモーションテキスト: 170文字以内
- キーワード: 100文字以内、カンマ区切り、ゲーム系とTODO系の両方を入れて流入を広げる
- 著作権: `© 2026 satou0104`
- カテゴリ: ゲーム / サブ: パズル
- レーティング: 4+（年齢制限の質問はすべていいえ）
- サポートURLはバージョンページに入力（アプリ情報ページではない）
- 配信済みバージョンは編集不可。次のバージョンアップ時に修正する

---

## 広告（AdMob）関連の申告

- 年齢制限の「機能」セクションで広告だけ「はい」、他はすべて「いいえ」
- プライバシーデータ収集で申告が必要なもの: デバイスID・広告データ・製品の操作・クラッシュデータ
- 広告データのトラッキング目的使用: いいえ（ATT未実装の場合）

---

## app-ads.txt

- 開発者ウェブサイトのルートに置くファイル（アプリごとではなく開発者単位で1つ）
- `satou0104.github.io` リポジトリを作成してGitHub Pagesで公開するのが最も手軽
- 内容: `google.com, pub-8707369701475326, DIRECT, f08c47fec0942fa0`
- App StoreのアプリリスティングにサポートURLを登録しないとAdMobが検出できない
- 配信済みアプリはバージョンアップ時にサポートURLを追加する

---

## PRIVACY.md / SUPPORT.md

- GitHubリポジトリのルートに作成してpush
- プライバシーポリシーURL: `https://github.com/satou0104/<repo>/blob/main/PRIVACY.md`
- サポートURL: `https://github.com/satou0104/<repo>/blob/main/SUPPORT.md`
- AdMobを使っている場合は `PRIVACY.md` にAdMob/Googleのプライバシーポリシーへのリンクを明記する

---

## Apple審査対応

### Guideline 4.2 (Minimum Functionality)
- WebViewベースのアプリは「Webサイトでもできる」と判断されやすい
- ネイティブ機能（ローカル通知等）の追加が効果的
- グラフ、マスコット、独自機能を追加
- 異議申し立て（App Reviewへの返信）も有効

### Guideline 1.4.1 (Safety - Physical Harm)
- 体重管理アプリは「医療情報」と見なされる
- アプリ内に免責事項と引用元リンクを記載する必要がある
- 「医療アドバイスではない」旨の明記
- 厚生労働省等の公的機関へのリンクを追加
- e-ヘルスネットは2025年3月末で閉鎖 → 健康日本21（kennet.mhlw.go.jp）に移行

---

## プライバシーポリシーの更新（広告追加時）

- AdMob使用時は「データ収集なし」から変更が必要
- App Store Connectの「アプリのプライバシー」で使用状況データ・デバイスIDを申告
- `README.md` のプライバシーポリシーにAdMobのデータ収集について追記
- Googleのプライバシーポリシーへのリンクを追加

---

## .gitignore の設定

- 証明書ファイル（`.key`, `.p12`, `.pem`, `.cer`, `.mobileprovision`）を必ず除外
- `node_modules/`, `ios/App/Pods/`, `DerivedData/` を除外
- OS生成ファイル（`.DS_Store`, `Thumbs.db`）を除外

---

## UI実装ノウハウ

### Canvas APIによるグラフ
- 外部ライブラリなしで Canvas API で描画
- `devicePixelRatio` に合わせてcanvas解像度を設定（Retina対応）
- Y軸ラベルは0.5単位に丸め、範囲に応じてステップを自動調整（0.5/1/2）
- 7日/30日の切り替えボタン

### スワイプ機能
- `touchstart`/`touchmove`/`touchend` イベントで実装
- `touchmove` で指の動きに追従して `translateX` でスライド
- `touchend` でスワイプ距離を判定（閾値40px）
- アニメーション付きで月を切り替え
- `{ passive: true }` オプションでパフォーマンス最適化

### セーフエリア対応（iPhoneノッチ・ホームバー）
- viewportに `viewport-fit=cover` を追加
- bodyに `padding-top: env(safe-area-inset-top)` と `padding-bottom: env(safe-area-inset-bottom)`
- 横スクロール防止: `html, body { overflow-x: hidden; width: 100%; }`

### マスコット画像
- SVGでの描画は品質に限界がある → PNG画像を推奨
- ChatGPTで複数パターンの画像を生成
- 透過PNGで作成し、全画像を同じサイズに統一
- グラフ内に `position: absolute` で中央配置、`opacity: 0.3` で透過表示
- `pointer-events: none` でグラフ操作を妨げない

### 保留色モード
- CSSの `repeating-linear-gradient` で斜線模様を実現
- 白16px + 色16pxの32px間隔連続
- 成功日数に応じてクラスを切り替え
- 色が薄い場合はrgbaの透明度を上げる（0.15→0.25〜0.3）
- レインボーは各色を16px間隔で配置

### トグルスイッチ
- CSSのみでiOS風トグルスイッチを実装
- `LocalStorage` で設定値を保存・復元
- トグル変更時にリアルタイムで画面に反映
- デフォルト値の管理（イルカ: ON、保留色: OFF、リマインダー: OFF）

### CSSレイアウト
- flexboxの `gap` プロパティで要素間の間隔を制御（paddingではない）
- `position: absolute` で画像を配置すると、テキストの位置に影響しない
- カレンダーセルは固定px（`height: 80px`）でテキスト量による変動を防止
- `text-overflow: ellipsis` ではみ出すテキストを省略

---

## 既存環境の流用

- 左右アプリで作成済みの証明書・Provisioning Profileを再利用
- Codemagicの環境変数（API Key等）は共通で使用可能
- 新しいBundle IDの登録: `com.satou0104.<appname>`

---

## Toggle-Nで得たノウハウ（2026年4月）

### Codemagic: xcworkspace vs xcodeproj
- CocoaPods使用時は必ず `--workspace` を使う（`--project` だと `import Capacitor` が解決できずビルド失敗）
- `codemagic.yaml` の変数名も `XCODE_WORKSPACE` にする
- 正しい設定:
  ```yaml
  vars:
    XCODE_WORKSPACE: "ios/App/App.xcworkspace"
    XCODE_SCHEME: "App"
  scripts:
    - name: Build iOS
      script: |
        xcode-project build-ipa \
          --workspace "$XCODE_WORKSPACE" \
          --scheme "$XCODE_SCHEME"
  ```

### Codemagic: ビルド番号インクリメント必須
- 同じビルド番号を2回アップロードすると `The bundle version must be higher than the previously uploaded version` エラーになる
- `agvtool new-version` で毎回自動インクリメントする
- CocoaPods installの後、code signing設定の前に実行する:
  ```yaml
  - name: Increment build number
    script: |
      cd ios/App
      agvtool new-version -all $(($(date +%s) / 60))
  ```

### Codemagic: app_store_connect の認証方式
- `api_key` / `key_id` / `issuer_id` 方式ではなく `auth: integration` を使う
- `integrations: app_store_connect: codemagic` と組み合わせる
- `instance_type: mac_mini_m1` を指定する

### npx cap sync の実行場所
- `package.json` があるフォルダ（アプリのルート）で実行する
- 一つ上のフォルダで実行すると `could not determine executable to run` エラーになる

### Capacitor: iOSデプロイメントターゲット
- `npx cap add ios` で生成される `Podfile` と `project.pbxproj` は自動で `14.0` になる場合がある
- 念のため確認してから修正する（毎回手動修正が不要なこともある）

### セーフエリアの背景色
- iPhoneのホームバー周辺（セーフエリア）がWebViewのデフォルト白になる場合がある
- `capacitor.config.json` の `ios.backgroundColor` でアプリ背景色を指定して解消:
  ```json
  "ios": {
    "contentInset": "always",
    "backgroundColor": "#0a0a0f"
  }
  ```

### AdMob: インタースティシャル + リワード実装パターン
- `@capacitor-community/admob@^7.0.3` をインストール（Capacitor 7に合わせる）
- `npx cap sync ios` でPodfileに `CapacitorCommunityAdmob` が自動追加される
- `app.js` での実装パターン:
  ```js
  async function initAdMob() {
    const { AdMob } = Capacitor.Plugins;
    if (!AdMob) return;
    await AdMob.initialize({ requestTrackingAuthorization: false });
  }

  async function showInterstitialAd() {
    const { AdMob } = Capacitor.Plugins;
    if (!AdMob) return;
    await AdMob.prepareInterstitial({ adId: '広告ユニットID' });
    await AdMob.showInterstitial();
  }

  async function showRewardedAd(onRewarded) {
    const { AdMob } = Capacitor.Plugins;
    if (!AdMob) { onRewarded(); return; }
    await AdMob.prepareRewardVideoAd({ adId: '広告ユニットID' });
    AdMob.addListener('onRewarded', () => { onRewarded(); });
    await AdMob.showRewardVideoAd();
  }
  ```
- 広告取得失敗時もコールバックを実行してユーザー体験を損なわないようにする

### App Store Connect: 概要テキストの注意点
- `★` などの特殊文字は「無効な文字」として弾かれる
- `×`（全角）も弾かれる場合がある → `x`（半角）を使う
- 絵文字は使用可能

### App Store Connect: プライバシー申告（AdMob使用時）
- 「データを収集する」→ はい
- 申告項目: デバイスID（サードパーティ広告）・広告データ・製品の操作・クラッシュデータ
- トラッキング目的の使用: いいえ（ATT未実装の場合）
- 連絡先情報（名前・メール・電話・所在地）はすべてチェックなし

#### 各データタイプの詳細設定

**1. デバイスID（Device ID）**
- 使用目的: ☑ サードパーティ広告
- ユーザに関連付けられていますか？ → いいえ
- トラッキングに使用されますか？ → いいえ

**2. 広告データ（Advertising Data）**
- 使用目的: ☑ サードパーティ広告
- ユーザに関連付けられていますか？ → いいえ
- トラッキングに使用されますか？ → いいえ

**3. 製品の操作（Product Interaction）**
- 使用目的: ☑ サードパーティ広告、☑ アナリティクス
- ユーザに関連付けられていますか？ → いいえ
- トラッキングに使用されますか？ → いいえ

**4. クラッシュデータ（Crash Data）**
- 使用目的: ☑ アナリティクス
- ユーザに関連付けられていますか？ → いいえ
- トラッキングに使用されますか？ → いいえ

#### まとめ表

| データタイプ | 使用目的 | ユーザに関連付け | トラッキング使用 |
|------------|---------|----------------|---------------|
| デバイスID | サードパーティ広告 | いいえ | いいえ |
| 広告データ | サードパーティ広告 | いいえ | いいえ |
| 製品の操作 | サードパーティ広告<br>アナリティクス | いいえ | いいえ |
| クラッシュデータ | アナリティクス | いいえ | いいえ |

**重要ポイント:**
- すべて「ユーザに関連付けられていない」（AdMobは匿名データを使用）
- すべて「トラッキングに使用されない」（ATT未実装のため）
- 連絡先情報（名前・メール・電話・住所）は収集しない（すべてチェックなし）

### Contents.json: アイコンサイズ
- 新規プロジェクトの `Contents.json` はデフォルトで1サイズしか登録されていない
- 他アプリの `Contents.json` をそのまま流用する
- iPhoneのみ対応の場合に必要なサイズ: 20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024px

---

## セーフエリア・レイアウト安定化（Toggle-N追記・調査中）

### ダイアログ表示後にレイアウトが変化する問題
- iOSでダイアログ（overlay）を表示・非表示するとレイアウトが変化することがある
- ブラウザ（PC・GitHub Pages）では再現しない → iOS WebView固有の挙動
- 動的テキスト（innerHTML）をダイアログ内に追加してから発生するようになった
- 原因はまだ特定中。以下の対策を試したが完全解決には至っていない

### 試した対策
- `dialog-box` に `min-height` を設定してテキスト量でサイズが変わらないようにする
- `dialog-hint-desc` に `min-height` を設定
- ボードサイズを起動時に一度だけ計算して変数に固定する
- `DOMContentLoaded` 後に100ms遅延させてセーフエリア確定後にサイズ計算する
- 起動時の `window.innerHeight` をCSS変数 `--app-height` に固定して `.screen` の高さを固定する

### capacitor.config.jsonのbackgroundColor設定
- セーフエリア（ホームバー周辺）がWebViewのデフォルト白になる場合がある
- `ios.backgroundColor` にアプリ背景色を指定して解消する:
  ```json
  "ios": {
    "contentInset": "always",
    "backgroundColor": "#0a0a0f"
  }
  ```
- `contentInset: "always"` と組み合わせて使う

---

## AdMob リワード広告の正しい実装（@capacitor-community/admob v7）

### 重要: showRewardVideoAd() は Promise<AdMobRewardItem> を返す
- v7では `showRewardVideoAd()` の `await` が広告クローズ後に解決し、報酬情報を直接返す
- イベントリスナー（`'onRewarded'` 等）は不要
- 古い記事にある `AdMob.addListener('onRewarded', ...)` は v7では動作しない

### 正しい実装パターン
```js
async function showRewardedAd(onRewarded) {
  try {
    const { AdMob } = Capacitor.Plugins;
    if (!AdMob) { onRewarded(); return; }
    await AdMob.prepareRewardVideoAd({ adId: REWARD_AD_ID });
    const rewardItem = await AdMob.showRewardVideoAd();
    if (rewardItem) { onRewarded(); }
  } catch (e) {
    onRewarded(); // 広告失敗時もコールバック実行
  }
}
```

### CSSアニメーション vs setInterval（iOS WebView）
- iOSのWebViewでは広告（ネイティブUI）表示中にCSSアニメーションが停止する
- `setInterval` も同様に停止する
- 解決策: 広告が閉じた後にアニメーション/点滅を開始する（`await` 解決後）
- `showRewardVideoAd()` の `await` が解決 = 広告が完全に閉じた後なので、その直後に処理を実行すれば問題ない

---

## AdMob広告表示後にスライダー（input[type=range]）が操作不能になる問題【重要】

### 問題
- AdMobのフルスクリーン広告（リワード・インタースティシャル）表示後、`input[type="range"]`のドラッグ操作が効かなくなる
- タップ操作（ボタン等）は問題なし。ドラッグ操作のみ影響を受ける
- ブラウザ（PC・GitHub Pages）では再現しない → iOS WebView固有の問題

### 原因
- **`viewport-fit=cover`が原因**
- `viewport-fit=cover`があると、WebViewがセーフエリアまで拡張され、`env(safe-area-inset-top)`が有効になる
- AdMobのネイティブUI（フルスクリーン広告）が表示・非表示されると、iOSがviewportを再計算する
- この再計算でタッチ判定の座標がずれ、スライダーのドラッグが効かなくなる

### 解決策
- **`viewport-fit=cover`を使わない**
- セーフエリアは`capacitor.config.json`の`contentInset: "always"`に任せる
- CSSの`env(safe-area-inset-top/bottom)`も不要

### 正しい設定
```html
<!-- ✅ 正しい（左右アプリと同じ） -->
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">

<!-- ❌ ダメ（広告後にスライダーが壊れる） -->
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, user-scalable=no">
```

```json
// capacitor.config.json でセーフエリアを管理
"ios": {
  "contentInset": "always",
  "backgroundColor": "#0a0a0f"
}
```

### 調査で判明したこと
- `position: fixed`のオーバーレイ（ダイアログ）は無関係
- `display: none` → `display: flex`の切り替えも無関係
- `async/await`のエラー処理も無関係
- DOMの再生成（`cloneNode` + `replaceChild`）でも解決しない
- **viewport-fit=coverの有無だけが左右アプリとの決定的な違いだった**

---

## 100ステージゲームのテンプレート構成（Toggle-Nベース）

### WebViewアプリのネイティブ化（必須）
- **テキスト選択・長押しメニューを無効化する**（ネイティブアプリらしくするため）
- CSSで以下を設定:
  ```css
  * {
    -webkit-user-select: none;      /* テキスト選択を無効化 (Safari/iOS) */
    user-select: none;              /* テキスト選択を無効化 (標準) */
    -webkit-touch-callout: none;    /* 長押しメニューを無効化 (iOS) */
  }
  ```
- これにより、テキストの長押し選択・コピー・検索メニューが表示されなくなる
- スライダーなどのインタラクティブ要素は正常に動作する

### アプリ構成
- `www/index.html`, `www/app.js`, `www/style.css` の3ファイル構成
- ルート直下にも同名ファイルをコピー（Codemagic対応）
- Capacitor 7 + iOS 14以上

### ステージ設計
- 固定シード（`seededRandom`）で再現性のあるステージ生成
- `tapCounts`（難易度）と `seeds`（乱数シード）の配列で100ステージを定義
- ステージ構成例: 易しい10 → 普通20 → 難しめ30 → 上級25 → 最上級15
- `minMoves`（最短手数）をステージデータに含めて星評価に使用
- 解のタップ列（`solution`）も保存してヒント機能に使用

### 星評価
- ★★★: 最短手数以内
- ★★: 最短×1.5以内
- ★: 最短×2以内
- ベストスコアを `localStorage` に保存（`{ moves, stars }`）
- ステージ選択画面に星バッジ表示
- クリア画面に星アニメーション + 手数/最短の比較表示

### ヒント機能
- 解のタップ列を保存しておき、`hintStep` で何手目まで案内済みかを管理
- ヒント使用時: 初期状態から `hintStep` 手分だけ再現 → 次の1手を点滅
- 点滅は `setInterval` で制御（CSSアニメーションはiOS広告表示後に停止するため）
- タップ・リセット・次のヒントで点滅停止（`stopHintBlink`）
- リワード広告連動: `await AdMob.showRewardVideoAd()` 解決後に `applyHint()` 実行

### 広告構成
- インタースティシャル: 5ステージ連続クリアで表示（`consecutiveClear % 5 === 0`）
- リワード: ヒント使用時に表示
- ホーム・ステージ選択に戻ると連続クリアカウントリセット
- 広告失敗時もコールバック実行（ユーザー体験を損なわない）

### 画面構成
- ホーム画面: ロゴ + PLAY + 遊び方 + クリア数/ステージ数
- ステージ選択: 5列グリッド + クリア済みバッジ + 星バッジ
- ゲーム画面: ヘッダー（戻る・ステージ名・リセット）+ 手数/残り + 星基準 + ボード + プログレスバー + ヒントボタン
- クリア画面: 星アニメーション + 手数/最短 + 次のステージ/ステージ選択
- 遊び方画面: ルール説明 + インタラクティブデモ

### UI共通パターン
- ダークテーマ（`--bg: #0a0a0f`）
- セーフエリア対応（`env(safe-area-inset-top/bottom)`）
- `capacitor.config.json` の `ios.backgroundColor` でセーフエリア背景色を統一
- 画面遷移: `opacity` + `translateY` のCSSトランジション
- 初期画面は `no-transition` クラスでアニメーションスキップ
- ヒント確認ダイアログ: `dialog-overlay` + `dialog-box`

### codemagic.yaml テンプレート
- `instance_type: mac_mini_m1`
- `integrations: app_store_connect: codemagic`
- `xcworkspace` を使う（CocoaPods使用時は必須）
- `agvtool new-version` でビルド番号自動インクリメント
- `auth: integration` で App Store Connect 認証

---


## カラフルマッチ（色合わせパズル）で得たノウハウ（2026年5月）

### アプリ概要
- RGB色合わせパズルゲーム（100ステージ）
- Bundle ID: `com.satou0104.colormatch`
- アプリ名: カラフルマッチ（当初「カラーマッチング」→App Store名前重複で変更）
- 制限時間なし、色差基準でクリア判定

### 実装した機能
- 目標色とRGBスライダーで色を再現
- ステージごとに異なる色差基準（金・銀・銅の3段階評価）
- ヒント機能: 色の近さメーターを表示（リワード広告連動）
- インタースティシャル広告: 5ステージ連続クリアで表示
- ホーム画面: アニメーション付きRGB円 + グラデーションロゴ

### 色差基準の設定
- ステージ1-30: ★★★10 / ★★20 / ★30
- ステージ31-60: ★★★8 / ★★15 / ★25
- ステージ61-90: ★★★5 / ★★10 / ★15
- ステージ91-100: ★★★3 / ★★5 / ★10
- ★基準以内でクリア、それ以外は失敗

### UI実装のポイント
- Toggle-Nのデザインパターンを踏襲（ダークテーマ、グラデーション、円形ボタン）
- ホーム画面: 3つのRGB円が浮遊アニメーション（`@keyframes float`）
- ロゴ: RGBグラデーション + アニメーション（`@keyframes gradientShift`）
- STARTボタン: RGBグラデーション背景
- ヘッダー: 暗色半透明背景 + グラデーションタイトル + SVG円形アイコンボタン
- クリア画面: "CLEAR" 緑グラデーション
- 失敗画面: "FAILED" 赤グラデーション + "基準に届きませんでした"
- 色差基準表示: ★★★/★★/★ を色付きで表示（金・銀・銅）

### ヒント機能の実装
- ヒントボタン押下 → ダイアログ表示（「※広告が表示されます」）
- リワード広告視聴後に色の近さメーターを表示
- メーター: プログレスバー + テキスト（「完璧！」「とても近い！」など）
- ヒント使用後はボタンをグレーアウト（`opacity: 0.5`, `cursor: not-allowed`）
- 1ステージにつき1回のみ使用可能

### iOS WebViewでのスライダー操作問題
- **問題**: ヒント使用後（色差メーター表示後）にRGBスライダーが操作できなくなる
- **原因**: 色差メーターがスライダーの上に重なり、タッチイベントをブロックしていた
- **解決策**:
  1. スライダーに高いz-index（`z-index: 10`）を設定
  2. 色差メーターに低いz-index（`z-index: 1`）を設定
  3. メーター要素に `pointer-events: none` を追加（`.meter-bar`, `.meter-fill`, `.meter-text`）
  4. レイアウトを圧縮（色ボックス: 100px→80px、gap: 16px→12px）
- **教訓**: iOS WebViewでは要素の重なりが厳密に判定される。z-indexと`pointer-events`で制御する

### WebViewアプリのネイティブ化（必須）
- **問題**: テキストを長押しするとコピー・検索メニューが表示される（Webブラウザの挙動）
- **解決策**: CSSで以下を設定
  ```css
  * {
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
  }
  ```
- これでネイティブアプリと同じ挙動になる（必須設定）

### ステージ生成
- 固定シード（`seededRandom`）でランダムな目標色を生成
- シード値: `10000 + i * 137`（iはステージ番号）
- 色差計算: ユークリッド距離 `Math.sqrt((r1-r2)^2 + (g1-g2)^2 + (b1-b2)^2)`

### LocalStorage保存データ
```js
// ベストスコア
localStorage.setItem('colorMatchBest_' + stageId, JSON.stringify({
  diff: colorDifference,
  stars: stars
}));
```

### App Store Connect設定
- アプリ名: カラフルマッチ
- Bundle ID: com.satou0104.colormatch
- カテゴリ: ゲーム / パズル
- AdMob広告ID:
  - アプリID: `ca-app-pub-8707369701475326~1692514320`
  - インタースティシャル: `ca-app-pub-8707369701475326/2504085461`
  - リワード: `ca-app-pub-8707369701475326/9261065507`

### 開発の流れ
1. Toggle-Nプロジェクトをコピー
2. Bundle ID・アプリ名変更
3. `app.js`でゲームロジック実装（色差計算、ステージ生成）
4. `style.css`でUI調整（スライダー、色ボックス、メーター）
5. ヒント機能実装（リワード広告連動）
6. z-index・pointer-events調整（スライダー操作問題解決）
7. テキスト選択無効化（ネイティブ化）
8. `npx cap sync ios`
9. Xcodeでビルド・実機テスト
10. Codemagicでビルド・TestFlight配信

---

## Color Match（色合わせパズル）の作り方（参考資料）

### アプリコンセプト
- 目標色を見て、RGBスライダーを調整して同じ色を再現するパズルゲーム
- 100ステージで難易度が上がる（許容誤差、制限時間、色の複雑さ）
- 星評価: 色の一致度で★1〜3を獲得
- Toggle-Nのテンプレート構成をベースに開発

---

### ステージ設計

#### ステージデータ構造
```js
const stages = [
  { 
    id: 1, 
    targetColor: { r: 255, g: 100, b: 50 },
    tolerance: 30,        // 許容誤差（色差）
    timeLimit: 60,        // 制限時間（秒）
    difficulty: 'easy'
  },
  // ... 100ステージ
];
```

#### 難易度構成
- **ステージ1-20（易しい）**: 許容誤差30、制限時間60秒、原色に近い色
- **ステージ21-40（普通）**: 許容誤差20、制限時間45秒、中間色
- **ステージ41-60（難しめ）**: 許容誤差15、制限時間30秒、微妙な色合い
- **ステージ61-80（上級）**: 許容誤差10、制限時間20秒、グレー系・パステル系
- **ステージ81-100（最上級）**: 許容誤差5、制限時間15秒、複雑な色

#### 星評価基準
- ★★★: 色差5以内（ほぼ完璧）
- ★★: 色差10以内（良い）
- ★: 色差15以内（クリア）
- 色差の計算: `Math.sqrt((r1-r2)^2 + (g1-g2)^2 + (b1-b2)^2)`（ユークリッド距離）

---

### UI設計

#### 画面構成
1. **ホーム画面**: ロゴ + PLAY + 遊び方 + クリア数/100
2. **ステージ選択**: 5列グリッド + クリア済みバッジ + 星バッジ
3. **ゲーム画面**: 
   - ヘッダー（戻る・ステージ番号・残り時間）
   - 目標色の表示エリア（上半分）
   - 作成中の色の表示エリア（下半分）
   - RGBスライダー（3本）
   - RGB数値表示（0-255）
   - 色差メーター（リアルタイム）
   - 決定ボタン
4. **クリア画面**: 星アニメーション + 色差/許容誤差 + 次のステージ/ステージ選択
5. **失敗画面**: 時間切れ表示 + リトライ/ステージ選択

#### 色表示エリア
- 目標色: 画面上部に大きく表示（200x200pxの正方形）
- 作成中の色: 画面中央に表示（200x200pxの正方形）
- 両方を並べて比較しやすくする
- 背景は暗色（`#0a0a0f`）で色が映えるようにする

#### スライダーデザイン
- 各スライダーに色ラベル（R・G・B）と数値表示
- スライダーのトラック色をそれぞれの色に対応させる
  - Rスライダー: 赤のグラデーション
  - Gスライダー: 緑のグラデーション
  - Bスライダー: 青のグラデーション
- `input[type="range"]` のカスタムCSS（iOS対応）

#### 色差メーター
- リアルタイムで色差を表示（0〜100のプログレスバー）
- 色差が小さいほど緑、大きいほど赤にグラデーション
- 「あと少し！」「近い！」「遠い」などのテキスト表示

---

### ゲームロジック

#### 色差計算（ユークリッド距離）
```js
function calculateColorDifference(color1, color2) {
  const rDiff = color1.r - color2.r;
  const gDiff = color1.g - color2.g;
  const bDiff = color1.b - color2.b;
  return Math.sqrt(rDiff * rDiff + gDiff * gDiff + bDiff * bDiff);
}
```

#### 星評価判定
```js
function getStars(colorDiff) {
  if (colorDiff <= 5) return 3;
  if (colorDiff <= 10) return 2;
  if (colorDiff <= 15) return 1;
  return 0;
}
```

#### タイマー処理
```js
let timeLeft = stage.timeLimit;
let timerInterval = setInterval(() => {
  timeLeft--;
  updateTimerDisplay(timeLeft);
  if (timeLeft <= 0) {
    clearInterval(timerInterval);
    showFailScreen();
  }
}, 1000);
```

#### スライダー変更時の処理
```js
function onSliderChange() {
  const r = parseInt(rSlider.value);
  const g = parseInt(gSlider.value);
  const b = parseInt(bSlider.value);
  
  // 作成中の色を更新
  currentColorBox.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
  
  // RGB数値表示を更新
  rValue.textContent = r;
  gValue.textContent = g;
  bValue.textContent = b;
  
  // 色差をリアルタイム計算
  const diff = calculateColorDifference(
    { r, g, b },
    stage.targetColor
  );
  updateColorDiffMeter(diff);
}
```

#### 決定ボタン処理
```js
function onSubmit() {
  clearInterval(timerInterval);
  
  const r = parseInt(rSlider.value);
  const g = parseInt(gSlider.value);
  const b = parseInt(bSlider.value);
  
  const diff = calculateColorDifference(
    { r, g, b },
    stage.targetColor
  );
  
  const stars = getStars(diff);
  
  if (stars > 0) {
    saveBestScore(stageId, { diff, stars });
    showClearScreen(stars, diff);
  } else {
    showFailScreen();
  }
}
```

---

### ヒント機能

#### ヒントの種類
1. **1色のヒント**: R・G・Bのうち1色の正解値を表示（リワード広告）
2. **範囲ヒント**: 各色の正解値の±20の範囲を表示（リワード広告）
3. **完全ヒント**: すべての正解値を表示（リワード広告×2）

#### ヒント実装
```js
async function showColorHint() {
  try {
    const { AdMob } = Capacitor.Plugins;
    if (!AdMob) { applyHint(); return; }
    await AdMob.prepareRewardVideoAd({ adId: REWARD_AD_ID });
    const rewardItem = await AdMob.showRewardVideoAd();
    if (rewardItem) { applyHint(); }
  } catch (e) {
    applyHint(); // 広告失敗時もヒント表示
  }
}

function applyHint() {
  // 未使用のヒントを1つ適用
  if (!hintUsed.r) {
    rSlider.value = stage.targetColor.r;
    hintUsed.r = true;
    showHintMessage('Rの値をセットしました！');
  } else if (!hintUsed.g) {
    gSlider.value = stage.targetColor.g;
    hintUsed.g = true;
    showHintMessage('Gの値をセットしました！');
  } else if (!hintUsed.b) {
    bSlider.value = stage.targetColor.b;
    hintUsed.b = true;
    showHintMessage('Bの値をセットしました！');
  }
  onSliderChange(); // 色を更新
}
```

---

### 広告構成

#### インタースティシャル広告
- 5ステージ連続クリアで表示（Toggle-Nと同じパターン）
- ホーム・ステージ選択に戻ると連続クリアカウントリセット

#### リワード広告
- ヒント使用時に表示
- 広告視聴後にヒント適用
- 広告失敗時もヒント表示（ユーザー体験を損なわない）

---

### ステージ生成スクリプト

#### 100ステージの自動生成
```js
function generateStages() {
  const stages = [];
  
  for (let i = 1; i <= 100; i++) {
    let difficulty, tolerance, timeLimit;
    
    if (i <= 20) {
      difficulty = 'easy';
      tolerance = 30;
      timeLimit = 60;
    } else if (i <= 40) {
      difficulty = 'normal';
      tolerance = 20;
      timeLimit = 45;
    } else if (i <= 60) {
      difficulty = 'hard';
      tolerance = 15;
      timeLimit = 30;
    } else if (i <= 80) {
      difficulty = 'expert';
      tolerance = 10;
      timeLimit = 20;
    } else {
      difficulty = 'master';
      tolerance = 5;
      timeLimit = 15;
    }
    
    // ランダムな目標色を生成（seededRandom使用）
    const seed = 10000 + i * 137; // 固定シード
    const rng = seededRandom(seed);
    
    const targetColor = {
      r: Math.floor(rng() * 256),
      g: Math.floor(rng() * 256),
      b: Math.floor(rng() * 256)
    };
    
    stages.push({
      id: i,
      targetColor,
      tolerance,
      timeLimit,
      difficulty
    });
  }
  
  return stages;
}
```

---

### 色覚対応（アクセシビリティ）

#### 色盲モード
- 設定画面でトグルスイッチを追加
- 色差メーターに数値表示を追加（色だけに頼らない）
- スライダーに明確なラベルと数値表示

#### ハイコントラストモード
- 背景色と文字色のコントラスト比を確保（WCAG AA基準）
- ボタンに明確な枠線を追加

---

### LocalStorage保存データ

```js
// ベストスコア
localStorage.setItem('colorMatchBest_' + stageId, JSON.stringify({
  diff: colorDifference,
  stars: stars,
  time: timeUsed
}));

// 設定
localStorage.setItem('colorMatchSettings', JSON.stringify({
  colorBlindMode: false,
  highContrast: false,
  soundEnabled: true
}));

// 進行状況
localStorage.setItem('colorMatchProgress', JSON.stringify({
  clearedStages: [1, 2, 3, ...],
  totalStars: 150
}));
```

---

### 開発の流れ

1. **Toggle-Nのコピー**: プロジェクトフォルダをコピーして `color-match` にリネーム
2. **Bundle ID変更**: `com.satou0104.colormatch` に変更
3. **app.js書き換え**: ゲームロジックを色合わせに変更
4. **style.css調整**: スライダー、色表示エリアのスタイル追加
5. **ステージデータ生成**: 100ステージの目標色を生成
6. **ヒント機能実装**: リワード広告連動
7. **ローカルテスト**: ブラウザで動作確認
8. **iOS同期**: `npx cap sync ios`
9. **Xcodeでビルド**: 実機テスト
10. **Codemagic設定**: `codemagic.yaml` の Bundle ID とアプリ名を変更
11. **App Store Connect**: 新規アプリ登録、メタデータ入力
12. **審査提出**: プライバシーポリシー、スクリーンショット、説明文

---

### App Store メタデータ案

#### アプリ名
- 日本語: 色合わせパズル - Color Match
- 英語: Color Match Puzzle

#### サブタイトル
- 日本語: RGBで色を作る脳トレゲーム
- 英語: RGB Color Mixing Brain Game

#### キーワード
```
色,パズル,RGB,脳トレ,カラー,デザイン,ゲーム,クイズ,学習,教育
```

#### 説明文
```
目標の色を見て、RGBスライダーを調整して同じ色を再現するパズルゲーム！

【特徴】
・100ステージの色合わせチャレンジ
・星評価で腕試し
・制限時間内にクリアを目指そう
・ヒント機能で初心者も安心
・色覚に配慮したアクセシビリティ対応

【こんな人におすすめ】
・デザイナー、イラストレーター
・色彩感覚を鍛えたい人
・脳トレが好きな人
・パズルゲームが好きな人

RGBの仕組みを楽しく学べる教育的な要素もあります！
```

#### カテゴリ
- プライマリ: ゲーム
- セカンダリ: パズル

---

### プライバシーポリシー追記

`PRIVACY.md` に以下を追記:
```markdown
## 色覚対応について
本アプリは色盲モードを搭載しており、色だけに頼らない情報表示を行っています。
設定画面から有効化できます。
```

---

### 注意点

- **色差計算の精度**: ユークリッド距離は人間の色知覚と完全には一致しないが、ゲームとしては十分
- **スライダーの操作性**: iOSのタッチ操作で細かい調整ができるよう、スライダーのサイズを大きめに
- **タイマーの停止**: 広告表示中はタイマーを一時停止する（`clearInterval` → 広告終了後に再開）
- **色の見やすさ**: 背景色を暗くして目標色が映えるようにする
- **審査対策**: 「教育的要素」を強調してMinimum Functionality回避

---

## カラフルマッチ開発で得た追加ノウハウ（2026年5月）

### UI/UX改善: 色の近さメーターの視覚化

#### 問題
- ユーザーから「メーターが何を示しているのか分からない」との指摘
- 初見で機能が理解できない

#### 解決策
1. **タイトルを明確に**: 「色の近さ」→「目標色との近さ」に変更
2. **メーターバーにラベル追加**: 左端「遠い」（赤）、右端「完璧」（緑）
3. **グラデーション表示**: 赤→黄→緑のグラデーションで視覚的に分かりやすく
4. **パーセンテージ表示**: 「一致度: 85%」のように数値で明示
5. **遊び方に説明追加**: メーターの見方を詳しく説明

#### 実装例（HTML）
```html
<div class="color-diff-meter">
  <div class="meter-header">
    <div class="meter-label">目標色との近さ</div>
    <div class="meter-text">調整してください（一致度: 65%）</div>
  </div>
  <div class="meter-bar-container">
    <div class="meter-bar">
      <div class="meter-fill"></div>
    </div>
    <div class="meter-labels">
      <span class="meter-label-left">遠い</span>
      <span class="meter-label-right">完璧</span>
    </div>
  </div>
</div>
```

#### 実装例（CSS）
```css
.meter-fill {
  background: linear-gradient(to right, var(--danger), var(--warning), var(--success));
  transition: width 0.3s ease;
  pointer-events: none;
}

.meter-labels {
  display: flex;
  justify-content: space-between;
}

.meter-label-left {
  color: var(--danger);
  font-weight: 600;
}

.meter-label-right {
  color: var(--success);
  font-weight: 600;
}
```

#### 実装例（JavaScript）
```js
function updateColorDiffMeter(diff) {
  const maxDiff = 441; // RGB最大距離
  const percentage = Math.max(0, Math.min(100, 100 - (diff / maxDiff * 100)));
  
  document.getElementById('meter-fill').style.width = percentage + '%';
  
  const matchPercentage = Math.round(percentage);
  if (diff <= 5) {
    text.textContent = '完璧！（一致度: ' + matchPercentage + '%）';
  } else if (diff <= 10) {
    text.textContent = 'とても近い！（一致度: ' + matchPercentage + '%）';
  }
  // ...
}
```

### レイアウト調整: 要素間の間隔管理

#### 問題
- ヒント使用後にメーターが表示されると、スライダーとボタンが近すぎて重なる
- 動的に要素が追加されるとレイアウトが崩れる

#### 解決策
1. **固定マージンを使用**: `margin-top: auto` → `margin-top: 16px` に変更
2. **メーター自体にもマージン追加**: `margin-bottom: 8px`
3. **flexboxの`gap`を活用**: 要素間の間隔を統一

#### 実装例
```css
.color-diff-meter {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 8px; /* ボタンとの間隔確保 */
}

.game-buttons {
  display: flex;
  gap: 12px;
  margin-top: 16px; /* 固定マージンで安定化 */
}
```

### App Store Connect: キーワード選定のコツ

#### カラフルマッチで使用したキーワード
```
色,パズル,RGB,脳トレ,カラー,配色,デザイン,ゲーム,クイズ,学習,教育,色彩,グラデーション,カラーマッチング,色合わせ
```

#### キーワード選定の戦略
1. **核心機能**: 色、カラー、RGB、色彩、配色
2. **ジャンル**: パズル、ゲーム、脳トレ、クイズ
3. **ターゲット層**: デザイン、学習、教育
4. **具体的な機能**: カラーマッチング、色合わせ、グラデーション
5. **100文字以内に収める**: カンマ区切りで効率的に

#### サブタイトル（30文字以内）
- 採用: 「RGBで色を作る脳トレパズル」（15文字）
- シンプルで分かりやすく、「脳トレ」でカジュアル層にもアピール

### Contents.json の正しいフォーマット

#### 問題
- 1行JSONは読みにくく、編集ミスが起きやすい
- 不要なフィールド（`expected-size`, `folder`）が含まれている

#### 解決策
- 適切にインデントされたJSONに整形
- 不要なフィールドを削除
- iPhone/iPad/ios-marketingの順に整理

#### 正しいフォーマット例
```json
{
  "images": [
    {
      "size": "20x20",
      "idiom": "iphone",
      "filename": "20.png",
      "scale": "1x"
    },
    {
      "size": "60x60",
      "idiom": "iphone",
      "filename": "180.png",
      "scale": "3x"
    },
    {
      "size": "1024x1024",
      "idiom": "ios-marketing",
      "filename": "1024.png",
      "scale": "1x"
    }
  ],
  "info": {
    "version": 1,
    "author": "xcode"
  }
}
```

### 広告IDの管理

#### テスト用広告ID（開発時）
```js
const INTERSTITIAL_AD_ID = 'ca-app-pub-3940256099942544/4411468910';
const REWARD_AD_ID = 'ca-app-pub-3940256099942544/1712485313';
```

#### 本番用広告ID（カラフルマッチ）
```js
const INTERSTITIAL_AD_ID = 'ca-app-pub-8707369701475326/2504085461';
const REWARD_AD_ID = 'ca-app-pub-8707369701475326/9261065507';
```

#### 管理のコツ
- 開発中はテスト用IDを使用
- 審査提出前に必ず本番用IDに変更
- `www/app.js` と `app.js` の両方を更新
- コメントで「テスト用」「本番用」を明記

### 開発効率化のTips

#### ファイル同期の自動化
```powershell
# 一括コピーコマンド
Copy-Item www/index.html index.html; Copy-Item www/app.js app.js; Copy-Item www/style.css style.css
```

#### ブラウザでの動作確認
- `index.html` をブラウザで開いて動作確認
- AdMob機能は実機でのみ動作（ブラウザではスキップされる）
- レイアウト・ロジックの確認はブラウザで十分

#### Xcodeでの実機テスト
- `npx cap sync ios` で変更を同期
- Xcodeで実機ビルド・テスト（環境はWindowsなのでMacは使ってない）
- 広告表示、スライダー操作、セーフエリアを確認
---


## カラージャンプ（ジャンプアクションパズル）

### アプリコンセプト
- 浮遊する円を飛び移りながらゴールを目指すジャンプアクションパズル
- 100ステージで難易度が上がる
- CSSアニメーションとJavaScriptの物理演算を組み合わせた実装
- Toggle-Nのテンプレート構成をベースに開発

---

### ゲームルール

#### 基本ルール
1. プレイヤー（円）が画面左側からスタート
2. タップ（またはクリック）でジャンプ
3. 浮遊する円（足場）に着地しながら進む
4. 画面下に落ちるとゲームオーバー
5. ゴール地点に到達するとクリア

#### 拡張ルール（難易度を上げる）
1. **色合わせ**: プレイヤーと同じ色の足場にしか着地できない
2. **色変更ゾーン**: 通過するとプレイヤーの色が変わる
3. **動く足場**: 横に移動する足場
4. **消える足場**: 着地すると一定時間後に消える
5. **トゲ付き足場**: 触れるとゲームオーバー

---

### ステージ設計

#### ステージデータ構造
```js
const stages = [
  {
    id: 1,
    platforms: [
      { x: 150, y: 400, radius: 40, color: 'blue', type: 'normal' },
      { x: 300, y: 350, radius: 35, color: 'blue', type: 'normal' },
      { x: 450, y: 300, radius: 40, color: 'blue', type: 'normal' },
      { x: 600, y: 250, radius: 45, color: 'blue', type: 'goal' }
    ],
    playerStart: { x: 50, y: 450, color: 'blue' },
    difficulty: 'easy'
  },
  // ... 100ステージ
];
```

#### 難易度構成
- ステージ1-20（易しい）: 足場が多い、色合わせなし、動かない
- ステージ21-40（普通）: 足場が少ない、色合わせあり
- ステージ41-60（難しめ）: 動く足場、色変更ゾーン
- ステージ61-80（上級）: 消える足場、トゲ付き足場
- ステージ81-100（最上級）: すべての要素を組み合わせ

#### 星評価基準
- 星星星: ノーミスクリア
- 星星: 3回以内の落下でクリア
- 星: クリア（落下回数制限なし）

---

### UI設計

#### 画面構成
1. ホーム画面: ロゴ + PLAY + 遊び方 + クリア数/100
2. ステージ選択: 5列グリッド + クリア済みバッジ + 星バッジ
3. ゲーム画面:
   - ヘッダー（戻る・ステージ番号・リセット）
   - ゲームエリア（プレイヤー + 足場）
   - 落下回数表示
   - タップでジャンプ（画面全体がタップ領域）
4. クリア画面: 星アニメーション + 落下回数 + 次のステージ/ステージ選択
5. 遊び方画面: ルール説明 + インタラクティブデモ

#### ゲームエリアデザイン
- 背景: ダークテーマ（`#0a0a0f`）、グラデーション
- プレイヤー: 円形、グラデーション、影付き
- 足場: 円形、グラデーション、浮遊アニメーション
- ゴール: 星形または特別な円、光るアニメーション

---

### CSS実装（重要）

#### 浮遊アニメーション
```css
.platform {
  position: absolute;
  border-radius: 50%;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  animation: float 3s ease-in-out infinite;
  transition: transform 0.3s ease;
}

@keyframes float {
  0%, 100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-15px);
  }
}

/* 各足場にアニメーション遅延を設定 */
.platform:nth-child(1) { animation-delay: 0s; }
.platform:nth-child(2) { animation-delay: 0.3s; }
.platform:nth-child(3) { animation-delay: 0.6s; }
.platform:nth-child(4) { animation-delay: 0.9s; }
```

#### プレイヤーのグラデーション
```css
.player {
  position: absolute;
  width: 50px;
  height: 50px;
  border-radius: 50%;
  background: linear-gradient(135deg, #4dabf7, #74c0fc);
  box-shadow: 
    0 4px 16px rgba(77, 171, 247, 0.5),
    inset 0 -2px 8px rgba(0, 0, 0, 0.2);
  transition: transform 0.1s ease;
}

.player.jumping {
  animation: spin 0.5s linear;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
```

#### 足場の色バリエーション
```css
.platform.red {
  background: linear-gradient(135deg, #ff6b6b, #ff8787);
  box-shadow: 0 8px 24px rgba(255, 107, 107, 0.4);
}

.platform.blue {
  background: linear-gradient(135deg, #4dabf7, #74c0fc);
  box-shadow: 0 8px 24px rgba(77, 171, 247, 0.4);
}

.platform.green {
  background: linear-gradient(135deg, #51cf66, #69db7c);
  box-shadow: 0 8px 24px rgba(81, 207, 102, 0.4);
}

.platform.yellow {
  background: linear-gradient(135deg, #ffd43b, #ffe066);
  box-shadow: 0 8px 24px rgba(255, 212, 59, 0.4);
}

.platform.purple {
  background: linear-gradient(135deg, #a29bfe, #b8b5ff);
  box-shadow: 0 8px 24px rgba(162, 155, 254, 0.4);
}
```

#### 着地時のエフェクト
```css
.platform.landed {
  animation: bounce 0.3s ease-out;
}

@keyframes bounce {
  0% { transform: scale(1) translateY(0); }
  50% { transform: scale(1.1, 0.9) translateY(5px); }
  100% { transform: scale(1) translateY(0); }
}
```

#### ゴールのアニメーション
```css
.platform.goal {
  background: linear-gradient(135deg, #ffd43b, #ffe066, #ffd43b);
  background-size: 200% 200%;
  animation: 
    float 3s ease-in-out infinite,
    glow 2s ease-in-out infinite;
  box-shadow: 
    0 8px 24px rgba(255, 212, 59, 0.6),
    0 0 40px rgba(255, 212, 59, 0.4);
}

@keyframes glow {
  0%, 100% {
    background-position: 0% 50%;
    box-shadow: 
      0 8px 24px rgba(255, 212, 59, 0.6),
      0 0 40px rgba(255, 212, 59, 0.4);
  }
  50% {
    background-position: 100% 50%;
    box-shadow: 
      0 8px 32px rgba(255, 212, 59, 0.8),
      0 0 60px rgba(255, 212, 59, 0.6);
  }
}
```

#### 消える足場のアニメーション
```css
.platform.disappearing {
  animation: fadeOut 1s ease-out forwards;
}

@keyframes fadeOut {
  0% {
    opacity: 1;
    transform: scale(1);
  }
  100% {
    opacity: 0;
    transform: scale(0.5);
  }
}
```

#### トゲ付き足場
```css
.platform.spike {
  background: linear-gradient(135deg, #d63031, #ff7675);
  box-shadow: 0 8px 24px rgba(214, 48, 49, 0.4);
  position: relative;
}

.platform.spike::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 0;
  height: 0;
  border-left: 8px solid transparent;
  border-right: 8px solid transparent;
  border-bottom: 16px solid rgba(255, 255, 255, 0.3);
}
```

#### 動く足場
```css
.platform.moving {
  animation: 
    float 3s ease-in-out infinite,
    moveHorizontal 4s ease-in-out infinite;
}

@keyframes moveHorizontal {
  0%, 100% {
    left: var(--start-x);
  }
  50% {
    left: var(--end-x);
  }
}
```

#### 背景のグラデーション
```css
.game-area {
  position: relative;
  width: 100%;
  height: 600px;
  background: linear-gradient(180deg, #0a0a0f 0%, #1a1a2e 100%);
  overflow: hidden;
}

.game-area::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: radial-gradient(circle at 50% 50%, rgba(77, 171, 247, 0.1) 0%, transparent 70%);
  pointer-events: none;
}
```

#### ジャンプ軌跡のエフェクト
```css
.jump-trail {
  position: absolute;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(77, 171, 247, 0.6) 0%, transparent 70%);
  animation: trailFade 0.5s ease-out forwards;
  pointer-events: none;
}

@keyframes trailFade {
  0% {
    opacity: 1;
    transform: scale(1);
  }
  100% {
    opacity: 0;
    transform: scale(0.3);
  }
}
```

---

### JavaScript実装

#### プレイヤーの物理演算
```js
const player = {
  x: 50,
  y: 450,
  radius: 25,
  velocityY: 0,
  gravity: 0.6,
  jumpPower: -14,
  color: 'blue',
  isJumping: false,
  fallCount: 0
};

function updatePlayer() {
  // 重力を適用
  player.velocityY += player.gravity;
  player.y += player.velocityY;
  
  // プレイヤーの位置を更新
  const playerElement = document.getElementById('player');
  playerElement.style.left = player.x + 'px';
  playerElement.style.top = player.y + 'px';
  
  // 画面下に落ちたらゲームオーバー
  if (player.y > 650) {
    player.fallCount++;
    resetPlayerPosition();
  }
  
  // ジャンプ中の回転エフェクト
  if (player.velocityY < 0) {
    playerElement.classList.add('jumping');
  } else {
    playerElement.classList.remove('jumping');
  }
}

function jump() {
  if (!player.isJumping) {
    player.velocityY = player.jumpPower;
    player.isJumping = true;
    
    // ジャンプ軌跡エフェクトを追加
    createJumpTrail(player.x, player.y);
  }
}

function createJumpTrail(x, y) {
  const trail = document.createElement('div');
  trail.className = 'jump-trail';
  trail.style.left = x + 'px';
  trail.style.top = y + 'px';
  document.getElementById('game-area').appendChild(trail);
  
  setTimeout(() => trail.remove(), 500);
}

// タップでジャンプ
document.getElementById('game-area').addEventListener('touchstart', jump);
document.getElementById('game-area').addEventListener('click', jump);
```

#### 当たり判定
```js
function checkCollision() {
  const stage = stages[currentStage - 1];
  
  stage.platforms.forEach(platform => {
    const distance = Math.sqrt(
      (player.x - platform.x) ** 2 + 
      (player.y - platform.y) ** 2
    );
    
    // 円同士の当たり判定
    if (distance < player.radius + platform.radius) {
      // 上から着地した場合のみ
      if (player.velocityY > 0) {
        // 色合わせチェック
        if (platform.type === 'normal' && platform.color !== player.color) {
          return; // 色が違う場合は着地できない
        }
        
        // トゲ付き足場
        if (platform.type === 'spike') {
          player.fallCount++;
          resetPlayerPosition();
          return;
        }
        
        // 着地処理
        player.y = platform.y - platform.radius - player.radius;
        player.velocityY = 0;
        player.isJumping = false;
        
        // 着地エフェクト
        const platformElement = document.querySelector(`[data-platform-id="${platform.id}"]`);
        platformElement.classList.add('landed');
        setTimeout(() => platformElement.classList.remove('landed'), 300);
        
        // 消える足場
        if (platform.type === 'disappear') {
          setTimeout(() => {
            platformElement.classList.add('disappearing');
            platform.active = false;
          }, 500);
        }
        
        // ゴール判定
        if (platform.type === 'goal') {
          clearStage();
        }
      }
    }
  });
}
```

#### ゲームループ
```js
let gameRunning = false;
let animationFrameId;

function gameLoop() {
  if (!gameRunning) return;
  
  updatePlayer();
  checkCollision();
  
  animationFrameId = requestAnimationFrame(gameLoop);
}

function startGame() {
  gameRunning = true;
  player.fallCount = 0;
  resetPlayerPosition();
  renderStage();
  gameLoop();
}

function stopGame() {
  gameRunning = false;
  cancelAnimationFrame(animationFrameId);
}
```

#### ステージレンダリング
```js
function renderStage() {
  const stage = stages[currentStage - 1];
  const gameArea = document.getElementById('game-area');
  gameArea.innerHTML = '';
  
  // プレイヤーを追加
  const playerElement = document.createElement('div');
  playerElement.id = 'player';
  playerElement.className = 'player ' + player.color;
  gameArea.appendChild(playerElement);
  
  // 足場を追加
  stage.platforms.forEach((platform, index) => {
    const platformElement = document.createElement('div');
    platformElement.className = 'platform ' + platform.color + ' ' + platform.type;
    platformElement.dataset.platformId = platform.id;
    platformElement.style.left = platform.x + 'px';
    platformElement.style.top = platform.y + 'px';
    platformElement.style.width = platform.radius * 2 + 'px';
    platformElement.style.height = platform.radius * 2 + 'px';
    platformElement.style.animationDelay = (index * 0.2) + 's';
    
    // 動く足場の設定
    if (platform.type === 'moving') {
      platformElement.style.setProperty('--start-x', platform.x + 'px');
      platformElement.style.setProperty('--end-x', (platform.x + platform.moveDistance) + 'px');
    }
    
    gameArea.appendChild(platformElement);
  });
}
```

---

### ステージ生成

#### 自動生成アルゴリズム
```js
function generateStage(stageId) {
  const seed = 10000 + stageId * 137;
  const rng = seededRandom(seed);
  
  const platformCount = Math.floor(stageId / 10) + 5; // 5〜15個
  const platforms = [];
  
  let lastX = 150;
  let lastY = 400;
  
  for (let i = 0; i < platformCount; i++) {
    const x = lastX + 100 + Math.floor(rng() * 100);
    const y = lastY - 50 + Math.floor(rng() * 100);
    const radius = 30 + Math.floor(rng() * 20);
    const color = colors[Math.floor(rng() * colors.length)];
    
    let type = 'normal';
    if (stageId > 40 && rng() > 0.7) type = 'moving';
    if (stageId > 60 && rng() > 0.8) type = 'disappear';
    if (stageId > 80 && rng() > 0.9) type = 'spike';
    
    platforms.push({
      id: i,
      x, y, radius, color, type,
      moveDistance: type === 'moving' ? 100 : 0,
      active: true
    });
    
    lastX = x;
    lastY = y;
  }
  
  // ゴールを追加
  platforms.push({
    id: platformCount,
    x: lastX + 150,
    y: lastY - 50,
    radius: 50,
    color: 'yellow',
    type: 'goal',
    active: true
  });
  
  return {
    id: stageId,
    platforms,
    playerStart: { x: 50, y: 450, color: platforms[0].color },
    difficulty: getDifficulty(stageId)
  };
}
```

---

### LocalStorage保存データ

```js
// ベストスコア
localStorage.setItem('colorJumpBest_' + stageId, JSON.stringify({
  fallCount: player.fallCount,
  stars: stars,
  time: timeUsed
}));

// 進行状況
localStorage.setItem('colorJumpProgress', JSON.stringify({
  clearedStages: [1, 2, 3, ...],
  totalStars: 150
}));
```

---

### App Store メタデータ案

#### アプリ名
- 日本語: カラージャンプ - Color Jump
- 英語: Color Jump Puzzle

#### サブタイトル
- 日本語: 飛び跳ねる色のパズル（12文字）
- 英語: Jumping Color Puzzle Game

#### キーワード
```
ジャンプ,パズル,アクション,色,カラー,脳トレ,ゲーム,カジュアル,タップ,反射神経
```

#### 説明文
```
浮遊する円を飛び移りながらゴールを目指すジャンプアクションパズル！

【ルール】
・タップでジャンプ
・浮遊する円に着地しながら進む
・同じ色の円にしか着地できない
・ゴールまで到達でクリア

【特徴】
・100ステージのジャンプチャレンジ
・星評価で腕試し
・美しいグラデーション表示
・シンプルだけど奥深い

【こんな人におすすめ】
・カジュアルゲームが好きな人
・反射神経を鍛えたい人
・短時間で遊べるゲームを探している人

タップするだけの簡単操作で誰でも楽しめる！
```

#### カテゴリ
- プライマリ: ゲーム
- セカンダリ: アクション

---

### 実装のポイント

#### CSSアニメーションの最適化
- `transform` と `opacity` のみを使用（GPUアクセラレーション）
- `will-change: transform` でパフォーマンス向上
- 不要なアニメーションは `animation-play-state: paused` で停止

#### タッチ操作の最適化
```css
.game-area {
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}
```

#### パフォーマンス最適化
- `requestAnimationFrame` でゲームループ制御
- 不要なDOM操作を避ける
- 当たり判定は必要な足場のみチェック

---

### 開発の流れ

1. Toggle-Nのコピー: プロジェクトフォルダをコピーして `color-jump` にリネーム
2. Bundle ID変更: `com.satou0104.colorjump` に変更
3. app.js書き換え: 物理演算、当たり判定、ゲームループを実装
4. style.css調整: 浮遊アニメーション、グラデーション、エフェクトを追加
5. ステージデータ生成: 100ステージの足場配置を生成
6. ローカルテスト: ブラウザで動作確認
7. iOS同期: `npx cap sync ios`
8. Xcodeでビルド: 実機テスト
9. Codemagicでビルド: TestFlight配信

---

### 注意点

- ジャンプの気持ちよさ: 重力とジャンプ力のバランス調整が重要
- 当たり判定の精度: 円同士の距離計算を正確に
- CSSアニメーションとJSの同期: `requestAnimationFrame` で制御
- 審査対策: 「アクションパズル」「反射神経トレーニング」を強調

---

---

## App Store Connect: アプリのプライバシー設定（AdMob使用時）

### データ収集
- 「はい、このアプリからデータを収集します」を選択

### 使用目的の選択
- **サードパーティ広告**: はい（AdMobはサードパーティ広告ネットワーク）
- **デベロッパの広告またはマーケティング**: いいえ
- **アナリティクス**: はい（AdMobがユーザー行動データを収集）
- **製品のパーソナライズ**: いいえ（ATT未実装のため）
- **アプリの機能**: いいえ
- **その他の目的**: いいえ

### 各データの設定
#### 製品の操作
- データ収集: はい
- 使用目的: アナリティクス、サードパーティ広告
- ユーザに関連付け: いいえ
- トラッキング: いいえ

#### 広告データ
- データ収集: はい
- 使用目的: サードパーティ広告
- ユーザに関連付け: いいえ
- トラッキング: いいえ

#### クラッシュデータ
- データ収集: はい
- 使用目的: アプリの機能
- ユーザに関連付け: いいえ
- トラッキング: いいえ

### 共通ポイント
- 「ユーザに関連付け」→ いいえ（匿名データのため）
- 「トラッキング」→ いいえ（ATT未実装のため）
- 連絡先情報（名前・メール・電話・所在地）はすべてチェックなし


---

## アプリ内評価（In-App Review）の実装（2026年9月）

### 概要
- 3日間体重を入力したらApp Storeの評価ダイアログを自動表示する機能
- iOS StoreKitのネイティブ評価ダイアログを使用
- 1回のみ表示（ユーザー体験を損なわない）

---

### 実装方法

#### 1. npmパッケージのインストール
```bash
npm install @capacitor-community/in-app-review@^7.0.0
```

**重要ポイント:**
- Capacitor 7に対応したバージョンを指定する（`^7.0.0`）
- `capacitor-rate-app` は Capacitor 7に対応していない（v6が存在しない）
- `@capacitor-community/in-app-review` が公式コミュニティの推奨プラグイン

#### 2. package.json の dependencies
```json
{
  "dependencies": {
    "@capacitor-community/admob": "^7.0.3",
    "@capacitor-community/in-app-review": "^7.0.0",
    "@capacitor/cli": "^7.0.0",
    "@capacitor/core": "^7.0.0",
    "@capacitor/ios": "^7.0.0",
    "@capacitor/local-notifications": "^7.0.6"
  }
}
```

#### 3. JavaScript実装（app.js）
```js
async checkAndRequestReview() {
    // 既に評価リクエストを表示したかチェック
    const hasRequestedReview = localStorage.getItem('hasRequestedReview');
    if (hasRequestedReview === 'true') {
        return;
    }

    // 入力日数をカウント
    const recordedDays = Object.keys(this.weightRecords).length;
    
    // 3日以上入力されている場合
    if (recordedDays >= 3) {
        // フラグを立てる（重複表示を防ぐ）
        localStorage.setItem('hasRequestedReview', 'true');
        
        // ネイティブアプリの場合
        if (window.Capacitor && window.Capacitor.isNativePlatform()) {
            try {
                // @capacitor-community/in-app-reviewプラグインを使用
                const { InAppReview } = Capacitor.Plugins;
                if (InAppReview) {
                    await InAppReview.requestReview();
                }
            } catch (e) {
                // エラーの場合でもフラグは立てたまま（ユーザー体験を損なわないため）
            }
        }
    }
},

saveWeight(date, weight) {
    // 999.99kgまでに制限、小数第2位まで
    if (weight > 999.99) {
        weight = 999.99;
    }
    weight = Math.round(weight * 100) / 100;
    const key = this.dateToString(date);
    this.weightRecords[key] = weight;
    this.saveToStorage();
    this.renderCalendar();
    
    // 評価リクエストをチェック
    this.checkAndRequestReview();
},
```

#### 4. Capacitor同期
```bash
npx cap sync ios
```

- `@capacitor-community/in-app-review` が自動的にPodfileに追加される
- ネイティブのiOSコードが自動的にプロジェクトに組み込まれる

---

### 動作の仕組み

1. **体重保存時にチェック**: `saveWeight()` 関数の最後で `checkAndRequestReview()` を呼び出す
2. **日数カウント**: `Object.keys(this.weightRecords).length` で入力済み日数を取得
3. **3日以上で表示**: 3日以上入力されていたら評価ダイアログを表示
4. **1回のみ**: `localStorage` で `hasRequestedReview` フラグを管理
5. **iOS StoreKit使用**: `InAppReview.requestReview()` がiOSの標準評価ダイアログを表示

---

### 重要ポイント

#### TestFlightでは表示されない
- TestFlightビルドでは評価ダイアログは表示されない（Apple仕様）
- 本番App Storeリリース版でのみ動作する
- テスト時は `console.log` やデバッグログで動作確認

#### Appleのガイドライン
- 評価リクエストは**年3回まで**に制限されている（iOS側の制限）
- 本実装では**初回の3日入力時に1回のみ**表示
- ユーザーが評価を拒否しても再度表示されない（フラグ管理）

#### エラーハンドリング
- 広告失敗時もフラグを立てる（ユーザー体験を損なわない）
- `try-catch` で例外をキャッチして無視する
- プラグインが見つからない場合も静かに失敗する

---

### トラブルシューティング

#### 問題: ビルドエラー「No matching version found for capacitor-rate-app@^6.0.0」
- **原因**: `capacitor-rate-app` は Capacitor 7に対応していない
- **解決**: `@capacitor-community/in-app-review@^7.0.0` を使用する

#### 問題: プラグインが認識されない
- **原因**: `npx cap sync ios` を実行していない
- **解決**: `npm install` の後に必ず `npx cap sync ios` を実行

#### 問題: 評価ダイアログが表示されない
- **原因1**: TestFlightビルドを使用している → 本番App Storeリリース版でテスト
- **原因2**: `hasRequestedReview` フラグが立っている → `localStorage.removeItem('hasRequestedReview')` でリセット
- **原因3**: 入力日数が3日未満 → 3日以上入力してテスト

---

### ベストプラクティス

1. **フラグ管理**: `localStorage` で表示済みフラグを管理
2. **1回のみ表示**: ユーザー体験を損なわないため
3. **エラー無視**: 広告失敗時も処理を続行
4. **自然なタイミング**: 体重入力後（ユーザーがアプリを使った直後）に表示
5. **デバッグログ削除**: 本番リリース前に `console.log` を削除

---

### Codemagic設定

- `codemagic.yaml` の修正は不要
- `npm install` で自動的に `@capacitor-community/in-app-review` がインストールされる
- `npx cap sync ios` で自動的にPodfileに追加される

---

### まとめ

- ✅ `@capacitor-community/in-app-review@^7.0.0` を使用
- ✅ 3日間入力後に評価ダイアログを表示
- ✅ 1回のみ表示（`localStorage` 管理）
- ✅ TestFlightでは動作しない（本番のみ）
- ✅ Appleのガイドライン準拠（年3回まで）

この実装により、ユーザーに自然なタイミングでアプリ評価を促すことができます。

