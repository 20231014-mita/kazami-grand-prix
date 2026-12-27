# 進み具合（2026-12-27）

## 今回終わったこと
PHASE 1・2・3・12、PHASE 9 の大部分、PHASE 10 の操作設定、画面全体の作り直し。

## 次に始める作業
PHASE 7。
- `js/data.js` の `CLASSES` に2段階を足す。id 0〜2 は記録の名前に使っているので変えず、3と4を追加する。
- 個性は `js/sim.js` の `think()` と `windUse()`、`k.ai` に持たせる。
- 新アイテムは `ITEMS`（data.js）、`ICON`（icons.js）、`roll()` と `use()`（sim.js）、見た目（fx.js）の4か所。

## 注意
- 走行の性能を変えたら `npm install` のあと `node tools/ghost.mjs` で開発者ゴーストを作り直す。走行の検査は `node tests/sim.mjs`。
- 新しいコースは `tracks.js` の `COURSES` に足す。`tornado` と `scuts`（嵐の近道）も必要。
- グランプリは4戦固定（`gp.i < 4`）。コースを増やすときはカップの定義へ直す。

## 公開の状態
この版は枝 `vol2` にあり、本番（main、GitHub Pages）にはまだ反映していない。所有者の承認後に main へ合わせる。
