/* 転がり方を、画面を止めずに裏で計算する。{sides,z,W,D,area,fast} を受け取り、rollDice の結果を返す（shapes.js） */
self.window=self;importScripts('shapes.js');
onmessage=e=>{const {sides,z,W,D,area,fast}=e.data;postMessage(rollDice(sides,z,W,D,area,sides.length>5?8:60,fast));};
