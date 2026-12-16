import { noImmediateReturn } from "./no-immediate-return.ts";
import { ruleTester } from "./rule-tester.ts";

ruleTester.run("no-immediate-return", noImmediateReturn, {
  valid: [
    "function f() { return 1 + 2; }",
    "function f() { const x = 1; console.log(x); return x; }",
    "function f() { const x: number = 1; return x; }",
    "function f() { const x = 1; return x + 1; }",
    "function f() { const x = 1, y = 2; return x; }",
    "function f() { const x = () => x; return x; }",
    "function f() { const { a } = { a: 1 }; return a; }",
    "function f() { var x = 1; return x; }",
    // The variable names an anonymous function or class (`.name`).
    "function f() { const handler = () => 1; return handler; }",
    "function f() { const h = function () {}; return h; }",
    "function f() { const Foo = class {}; return Foo; }",
    "type Fn = () => number; function f() { const h = (() => 1) as Fn; return h; }",
    "type Fn = () => number; function f() { const h = (() => 1) satisfies Fn; return h; }",
    "function f() { const h = (() => 1)!; return h; }",
    "type Fn = () => number; function f() { const h = <Fn>(() => 1); return h; }",
  ],
  invalid: [
    {
      // A named function expression keeps its own name.
      code: "function f() { const h = function named() {}; return h; }",
      errors: [{ messageId: "immediate", data: { name: "h" } }],
      output: "function f() { return function named() {}; }",
    },
    {
      code: "function f() { const total = 1 + 2; return total; }",
      errors: [{ messageId: "immediate", data: { name: "total" } }],
      output: "function f() { return 1 + 2; }",
    },
    {
      code: "async function f(load: () => Promise<number>) { const value = await load(); return value; }",
      errors: [{ messageId: "immediate", data: { name: "value" } }],
      output:
        "async function f(load: () => Promise<number>) { return await load(); }",
    },
    {
      code: "function f(n: number) { switch (n) { case 1: { let x = n * 2; return x; } } return 0; }",
      errors: [{ messageId: "immediate" }],
      output:
        "function f(n: number) { switch (n) { case 1: { return n * 2; } } return 0; }",
    },
    {
      code: "function f(n: number) { switch (n) { case 1: const x = n * 2; return x; } return 0; }",
      errors: [{ messageId: "immediate" }],
      output:
        "function f(n: number) { switch (n) { case 1: return n * 2; } return 0; }",
    },
    {
      // Returned directly, an object literal would face excess-property
      // checks against the return type: reported, not fixed.
      code: "interface Foo { a: number } function f(): Foo {\n  const x = { a: 1, extra: 2 };\n  return x;\n}",
      errors: [{ messageId: "immediate" }],
      output: null,
    },
    {
      // Also when the object literal is nested in the initializer.
      code: "interface Foo { a: number } function f(flag: boolean, o: Foo): Foo {\n  const v = flag ? { a: 1, extra: 2 } : o;\n  return v;\n}",
      errors: [{ messageId: "immediate" }],
      output: null,
    },
    {
      // A comment outside the expression would be lost: reported, not fixed.
      code: "function f() {\n  // the sum\n  const x = 1 + 2;\n  // done\n  return x;\n}",
      errors: [{ messageId: "immediate" }],
      output: null,
    },
  ],
});
