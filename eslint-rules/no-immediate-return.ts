import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES } from "@typescript-eslint/utils";

import { createRule } from "./create-rule.ts";

/** True when `node` is or contains an object literal (`[{ a: 1 }]`, `f ? { a: 1 } : o`). */
function containsObjectLiteral(
  node: TSESTree.Node,
  visitorKeys: Readonly<Record<string, readonly string[] | undefined>>,
): boolean {
  if (node.type === AST_NODE_TYPES.ObjectExpression) return true;
  return (visitorKeys[node.type] ?? []).some((key) => {
    const child: unknown = node[key as keyof TSESTree.Node];
    const children: unknown[] = Array.isArray(child) ? child : [child];
    return children.some(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        "type" in item &&
        containsObjectLiteral(item as TSESTree.Node, visitorKeys),
    );
  });
}

/**
 * True when `init` is an anonymous function or class, which takes its `.name`
 * from the variable: returning it directly would change that name. Looks
 * through type-only wrappers (`as`, `satisfies`, `!`, `<T>`), which erase at
 * compile time and so leave the naming in place.
 */
function namesAnonymousValue(init: TSESTree.Expression): boolean {
  let value = init;
  while (
    value.type === AST_NODE_TYPES.TSAsExpression ||
    value.type === AST_NODE_TYPES.TSSatisfiesExpression ||
    value.type === AST_NODE_TYPES.TSNonNullExpression ||
    value.type === AST_NODE_TYPES.TSTypeAssertion
  )
    value = value.expression;
  return (
    value.type === AST_NODE_TYPES.ArrowFunctionExpression ||
    ((value.type === AST_NODE_TYPES.FunctionExpression ||
      value.type === AST_NODE_TYPES.ClassExpression) &&
      value.id === null)
  );
}

/**
 * "No spurious variables": a variable assigned only to be returned by the next
 * statement is noise, so return the expression directly. Leaves an annotated
 * variable alone (`const x: Foo = …` can be there for its type check), and one
 * that names an anonymous function or class (it sets `.name`). It only
 * auto-fixes when no comment would be lost. An initializer that contains an
 * object literal anywhere is reported but not fixed: returned directly, the
 * literal becomes subject to excess-property checks against the return type,
 * which the variable avoided.
 */
export const noImmediateReturn = createRule({
  name: "no-immediate-return",
  meta: {
    type: "suggestion",
    fixable: "code",
    docs: {
      description:
        "Disallow assigning a variable only to return it in the next statement.",
    },
    messages: {
      immediate:
        "`{{name}}` is only returned by the next statement. Return the expression directly.",
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const { sourceCode } = context;

    function check(statements: TSESTree.Statement[]): void {
      statements.forEach((statement, index) => {
        const next = statements[index + 1];
        if (
          statement.type !== AST_NODE_TYPES.VariableDeclaration ||
          (statement.kind !== "const" && statement.kind !== "let") ||
          statement.declarations.length !== 1 ||
          next?.type !== AST_NODE_TYPES.ReturnStatement
        )
          return;
        const [declarator] = statement.declarations;
        if (
          declarator?.id.type !== AST_NODE_TYPES.Identifier ||
          declarator.id.typeAnnotation !== undefined ||
          declarator.init === null ||
          next.argument?.type !== AST_NODE_TYPES.Identifier ||
          next.argument.name !== declarator.id.name
        )
          return;
        if (namesAnonymousValue(declarator.init)) return;
        const [variable] = sourceCode.getDeclaredVariables(declarator);
        const reads = variable?.references.filter((ref) => ref.isRead()) ?? [];
        if (reads.length !== 1) return;
        const { init } = declarator;
        const lostComments = sourceCode
          .getCommentsInside(statement)
          .concat(sourceCode.getCommentsInside(next))
          .concat(sourceCode.getCommentsBefore(next))
          .filter(
            (comment) =>
              comment.range[0] < init.range[0] ||
              comment.range[1] > init.range[1],
          );
        context.report({
          node: declarator.id,
          messageId: "immediate",
          data: { name: declarator.id.name },
          fix:
            lostComments.length > 0 ||
            containsObjectLiteral(init, sourceCode.visitorKeys)
              ? undefined
              : (fixer) =>
                  fixer.replaceTextRange(
                    [statement.range[0], next.range[1]],
                    `return ${sourceCode.getText(init)};`,
                  ),
        });
      });
    }

    return {
      BlockStatement(node) {
        check(node.body);
      },
      SwitchCase(node) {
        check(node.consequent);
      },
    };
  },
});
