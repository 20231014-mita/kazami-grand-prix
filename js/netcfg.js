// オンライン対戦の接続先。通常は変更不要
export const NET = {
  // 部屋を見つけるための仲介役。PeerJS の無料公開サーバーを使う（レースの通信はここを通らない）
  // 自分で用意したサーバーに変えるときは { host: 'example.com', port: 443, path: '/', secure: true } のように書く
  broker: {},
  // 直接つなぐための経路を調べる無料サーバー
  stun: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'],
  // 直接つながらない回線のための中継。使うときだけ、docs/online.md の手順で作った住所を入れる
  relay: '',
  // 週の大会の順位表。docs/taikai.md の手順で作った2つの値を入れると、ゲームに「週の大会」が現れる
  // どちらもページを開いた人に見える値で、秘密の鍵ではない。記録を守るのは docs/database.rules.json のルール
  cup: { url: '', key: '' },
  // 接続用の部品 PeerJS 1.5.5（MITライセンス）。このページに同梱している
  lib: 'js/lib/peerjs-1.5.5.min.js'
};
