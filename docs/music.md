# 曲（MP3）の設定

v0.1.87から、BGM・開始・クリア・ゲームオーバーの曲はMP3です。旧曲（MIDI・SCC／FM）の資料は[music-chip.md](music-chip.md)に残しています。旧曲は、読み込みに失敗したときの代わりにも鳴らしません。

## 曲と割り当て

| コース | BGM | 開始 | クリア |
|---|---|---|---|
| 1 | Ignition Sky | Catapult | Blue Arc |
| 2 | Overdrive Horizon | Quick Silver | High Gear |
| 3 | Steel Advance | Cold Start | Blue Arc |
| 4 | 嵐を越えて | Quick Silver | High Gear |
| 5 | Ignition Sky | Catapult | 閃光の帰還 |
| シエラ縦断 | 黎明の航跡 | Cold Start | 閃光の帰還 |

ほかのコースは、全曲を順番に使います。ゲームオーバーの曲（Afterimage／Black Box／Signal Lost）は、墜落で飛行が終わるコースだけで鳴ります。

## 変え方

`public/songs/songs.json` を直します。

- `tracks`：曲の一覧。`kind`（flight＝BGM、start、clear、gameover）、`title`、`file`。BGMは `loopFrames`（くり返しの長さ。44.1kHzでのサンプル数）も書く。
- `default`：割り当てのないコースで、順番に使う曲。
- `courses`：コースごとの曲。BGMと各ジングルは別々に変えられる。複数書くと、その中で順番に使う。

**同じ名前のまま中身を差し替えないでください。** 一度聴いた曲は端末に残るので、前の曲が鳴り続けます。新しいファイル名で置き、一覧も直します。一覧から消えた曲は、端末からも自動で消えます。

## 鳴り方（`src/music/songs.js`）

| 場面 | 動き |
|---|---|
| 開始 | 発進と同時にジングル。終わって0.5秒後にBGM。発進音はジングルに置き換わる。計測は発進から |
| 一時停止・別のアプリへ | 止まる。再開すると続きから（ジングルなし） |
| クリア | BGMを0.1秒で消し、ゴールから0.4秒後に1回 |
| 墜落で終了 | BGMを止め、墜落音が消える0.7秒後に1回 |
| 読み込めない | 無音のまま飛べる。開始ジングルが間に合わないときは、いつもの発進音が鳴る |

音は先に展開してから鳴らします。展開後は1曲30〜38MBになるので、次の飛行に使う曲だけを持ちます。

## 音量

曲は全曲 −14 LUFS（聞こえる大きさの単位）にそろえて作られています。標準の設定では −23 LUFS 前後で鳴らします（`SONG_LEVEL`）。曲に埋もれないよう、電子音の効果音は4倍にしました（`CHIP_LIFT`）。音速突破の音と「Pull up!」は元の大きさです。最後に通る `src/feedback/master-output.js` が、大きな音が重なったときだけ頭を丸めて音割れを防ぎます。
