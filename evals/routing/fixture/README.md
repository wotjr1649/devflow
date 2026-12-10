# csvkit-lite

csvkit-lite is a library. It exports records. It writes CSV. It is small and it has no dependencies and it works in Node.

## Usage

```js
const { toCsv } = require("./src/csv");
console.log(toCsv([{ a: 1, b: "x" }]));
```
