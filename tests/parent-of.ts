import type ts from 'typescript';

/** A node's parent, or undefined at the top of the file: TypeScript's own types promise one always. */
export const parentOf = (node: ts.Node): ts.Node | undefined => node.parent;
