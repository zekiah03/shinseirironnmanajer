# Band Manager

バンド運営をスマホひとつで管理するための、招待制のメンバー専用Webアプリ。

- 📅 スケジュール・出欠
- 💴 お金の管理・精算（誰がいくら払って、誰がいくら受け取るかを自動計算）
- ✅ タスク管理
- 🎵 楽曲ライブラリ・セットリスト
- 👥 招待制ログイン（マジックリンク）

## 技術スタック

- **Next.js 15** (App Router) + React 19
- **Tailwind CSS**
- **Supabase** (Postgres + Auth + Row Level Security)
- **Vercel** デプロイ想定

## セットアップ手順

### 1. Supabase プロジェクトを作る

1. [supabase.com](https://supabase.com) でプロジェクトを作成
2. SQL Editor を開いて `supabase/schema.sql` の内容を貼り付けて実行
3. Authentication > Providers で **Email** を有効化（Magic Link）
4. Authentication > URL Configuration で
   - Site URL: 本番URL（例: `https://your-app.vercel.app`）
   - Redirect URLs に `https://your-app.vercel.app/auth/callback` を追加（ローカル開発する場合は `http://localhost:3000/auth/callback` も）

### 2. 環境変数

`.env.local` を作成：

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

`SUPABASE_SERVICE_ROLE_KEY` は Settings > API の "service_role" キー。招待リンクの検証時にRLSをバイパスして読むためだけに使用します。

### 3. ローカル起動

```bash
npm install
npm run dev
```

`http://localhost:3000` を開いてメールアドレスでログイン → オンボーディングでバンドを作成。

### 4. Vercel にデプロイ

1. このリポジトリを GitHub にプッシュ
2. Vercel で Import → 環境変数 4つ（上記）をセット
   - `NEXT_PUBLIC_SITE_URL` は本番URLに変える（招待リンクの生成に使用）
3. Deploy

デプロイ後、Supabase の Redirect URLs にも本番URLを追加してください。

## メンバーの招待方法

1. 管理者として「メンバー」タブを開く
2. メールアドレスを入力して「招待リンク発行」
3. 表示されたURLを相手に送る（メール、LINEなど）
4. 相手はリンクを開いてログイン後、参加完了

## ディレクトリ

```
app/
  (app)/        ログイン後の画面群（共通レイアウト）
    dashboard/  ホーム
    schedule/   予定・出欠
    money/      お金・精算
    tasks/      タスク
    setlists/   楽曲・セットリスト
    members/    メンバー・招待
  auth/         OAuth callback / sign out
  invite/       招待受諾
  login/        マジックリンクログイン
  onboarding/   初回プロフィール作成
lib/supabase/   Supabaseクライアント
supabase/       DBスキーマ（SQL）
```
