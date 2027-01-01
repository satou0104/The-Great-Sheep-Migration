# 羊の大移動

線を描いてひつじをゴールへ導くピクセルアートブリッジパズルゲーム

## 概要
谷に橋を描き、10匹のひつじのうち8匹以上をゴールへ導くパズルゲームです。全10ステージ。

## 技術スタック
- **フレームワーク**: Capacitor 7
- **対応プラットフォーム**: iOS 14+
- **広告**: AdMob（@capacitor-community/admob@^7.0.3）
- **通知**: Local Notifications（@capacitor/local-notifications@^7.0.6）

## 開発手順

### 初回セットアップ
```bash
# 依存関係のインストール
npm install

# iOSプロジェクト生成
npx cap add ios

# 同期
npx cap sync ios
```

### ファイル編集後の同期
```bash
# ルート直下のファイルを編集したら必ずwwwにコピー
Copy-Item index.html www/
Copy-Item game.js www/
Copy-Item styles.css www/

# Capacitor同期
npx cap sync ios
```

### ビルド
- Codemagicで自動ビルド（codemagic.yaml参照）
- TestFlightへ自動配信

## プライバシーポリシー
[PRIVACY.md](./PRIVACY.md) を参照

## サポート
[SUPPORT.md](./SUPPORT.md) を参照

## ライセンス
© 2027 satou0104
