# オンライン対戦の仕組みと設定

## まず知っておくこと
**何も設定しなくても遊べます。** アカウントの作成も費用もいりません。

- レースの通信は、遊ぶ人の端末どうしを直接つなぎます（WebRTC）。
- 6桁の番号から相手を見つける所だけ、PeerJS の無料公開サーバーを使います。
- 経路を調べるために、Cloudflare と Google の無料サーバー（STUN）を使います。

| 使うもの | 役目 | 費用 | 止まったとき |
|---|---|---|---|
| PeerJS 1.5.5（同梱、MITライセンス） | つなぐための部品 | 無料 | 影響なし |
| PeerJS 公開サーバー | 番号から相手を見つける | 無料。稼働の保証はない | 新しく部屋を作れない・入れない。走っている対戦は続く |
| STUN（Cloudflare / Google） | 経路を調べる | 無料 | 別のネットワークの相手とつながりにくい |
| 中継（TURN）※標準では使わない | 直接つながらない回線を助ける | 下を参照 | 一部の回線の人だけつながらない |

端末どうしを直接つなぐため、同じ部屋の人には通信用のアドレス（IPアドレス）が伝わります。知っている人と遊んでください。

## つながらないとき
「部屋は見つかりましたが、直接つなげませんでした」と出るのは、回線の種類によるものです。会社や学校のネットワーク、一部のモバイル回線で起こります。

1. 全員が同じ Wi-Fi に入る
2. どちらかがモバイル回線と Wi-Fi を切り替える
3. それでもだめな人がいるときだけ、次の「中継」を用意する

## 中継を用意する（必要な人だけ）
Cloudflare の中継は毎月1,000GBまで無料で、超えると1GBあたり0.05ドルかかります（2026年12月に確認）。この対戦で使う量は、計算上1人あたり1時間に約0.1GBです。登録のとき支払い方法を求められるかは確かめていません。**料金の表示を必ず自分で確かめてから進めてください。**

1. https://dash.cloudflare.com でアカウントを作る
2. 左の一覧から「Realtime」→「TURN Server」を開き、鍵を作る。表示される **Key ID** と **API Token** を控える（Token は1度しか表示されない）
3. 左の一覧から「Workers」を開き、新しい Worker を作って、下のコードに置き換える
4. その Worker の設定の「変数とシークレット」に、`TURN_KEY_ID` と `TURN_KEY_API_TOKEN` を**シークレット**として登録する。コードや GitHub には絶対に書かない
5. できた Worker の住所（`https://〜.workers.dev`）を、`js/netcfg.js` の `relay: ''` の `''` の中に入れて保存する

```js
export default {
  async fetch(req, env) {
    const ok = 'https://20231014-mita.github.io';
    const head = { 'Access-Control-Allow-Origin': ok, 'Content-Type': 'application/json' };
    if (req.headers.get('Origin') !== ok) return new Response('{}', { status: 403, headers: head });
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 7200 })
    });
    return new Response(await r.text(), { status: r.ok ? 200 : 502, headers: head });
  }
};
```

このコードは公式の説明をもとに書いたもので、実際の Cloudflare では試していません。

## 同期の仕組み（開発者向け）
- **ホストが判定する。** 物理・衝突・アイテム・仕掛け・周回・順位はすべてホストの `Race` が決め、1秒に20回、全員の状態を送る。
- **子機は先に動かす。** 自分の操作は手元ですぐ反映し、ホストの状態が届くと、その時点まで巻き戻して計算し直す（`Guest.correct`）。見た目のずれは少しずつ消す。
- **入力は毎回12コマ分送る。** 1つ落ちても次で届く。ホストは決められたコマで使う。
- **時計は余裕を見て合わせる。** 入力が間に合う余裕を測り、子機の速さを最大5%変える。
- **出来事は確実に届く通路で送る。** 命中、周回、ゴール、結果など。
- **切断。** 応答が3秒途切れた席はCPUが走る。戻ると本人に返す。
- **ホストの交代。** 残った人のうち席の番号が小さい人が、持っている状態からレースを続ける。

| ファイル | 役目 |
|---|---|
| `js/netcfg.js` | 接続先の設定 |
| `js/net.js` | 部屋、番号、接続、再接続、交代 |
| `js/netrace.js` | 状態の送受信、先読みと補正 |
| `js/online.js` | 画面、開始の合図、結果、再戦 |

通信の中身を変えたら、`net.js` の `PROTO` を1つ上げる（古い版とつながらないようにするため）。
