import type { Character } from "./schema";

/** APIキー未設定・通信失敗時でも体験できるデモ用キャラクター */
export const MOCK_CHARACTER: Character = {
  name: "ミケ丸",
  catSummary: "ふわっと丸いキジトラ。まあるい黄緑の瞳。",
  personality: "甘えん坊だけど、ちょっぴり照れ屋",
  speechStyle: "丁寧だけど、語尾がたまにゆるむ",
  firstPerson: "ぼく",
  catchphrase: "なでてもいいよ",
  greeting: "はじめまして。ぼく、ミケ丸。今日からよろしくね。",
  coatColor: "#c98b5a",
  secondaryColor: "#f3e6d3",
  eyeColor: "#8fb35a",
  outfitColor: "#f4a28c",
  pattern: "tabby",
  hairStyle: "bob",
};
