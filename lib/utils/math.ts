/**
 * Safe arithmetic expression evaluator for the Math Calculate node.
 * Supports numbers, the variables passed in (a, b, c, …), the operators
 * + - * / % ^, parentheses, unary minus and the helpers
 * min, max, round, floor, ceil, abs, sqrt, pow.
 *
 * Deliberately no eval / no globals — a malformed expression throws
 * with a readable message instead of executing anything.
 */

type Token =
  | { kind: "num"; value: number }
  | { kind: "name"; value: string }
  | { kind: "op"; value: string };

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    if (char === " " || char === "\t" || char === "\n" || char === "\r") {
      index += 1;
      continue;
    }
    if (/[0-9.]/.test(char)) {
      const match = /^[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?/.exec(source.slice(index));
      if (!match) throw new Error(`Unexpected character "${char}" in expression`);
      tokens.push({ kind: "num", value: Number(match[0]) });
      index += match[0].length;
      continue;
    }
    if (/[a-zA-Z_]/.test(char)) {
      const match = /^[a-zA-Z_][a-zA-Z0-9_]*/.exec(source.slice(index))!;
      tokens.push({ kind: "name", value: match[0] });
      index += match[0].length;
      continue;
    }
    if ("+-*/%^(),".includes(char)) {
      tokens.push({ kind: "op", value: char });
      index += 1;
      continue;
    }
    throw new Error(`Unexpected character "${char}" in expression`);
  }
  return tokens;
}

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  min: (...args) => Math.min(...args),
  max: (...args) => Math.max(...args),
  abs: (value) => Math.abs(value),
  sqrt: (value) => {
    if (value < 0) throw new Error("sqrt of a negative number");
    return Math.sqrt(value);
  },
  floor: (value) => Math.floor(value),
  ceil: (value) => Math.ceil(value),
  round: (value, digits = 0) => {
    const factor = 10 ** Math.max(0, Math.min(10, Math.trunc(digits)));
    return Math.round(value * factor) / factor;
  },
  pow: (base, exponent) => base ** exponent,
};

class Parser {
  private position = 0;

  constructor(
    private readonly tokens: Token[],
    private readonly vars: Record<string, number>
  ) {}

  private peek(): Token | undefined {
    return this.tokens[this.position];
  }

  private consume(expected?: string): Token {
    const token = this.tokens[this.position];
    if (!token) throw new Error("Expression ended unexpectedly");
    if (expected && (token.kind !== "op" || token.value !== expected)) {
      throw new Error(`Expected "${expected}" in expression`);
    }
    this.position += 1;
    return token;
  }

  private isOp(value: string): boolean {
    const token = this.peek();
    return !!token && token.kind === "op" && token.value === value;
  }

  parseExpression(): number {
    let value = this.parseTerm();
    while (this.isOp("+") || this.isOp("-")) {
      const op = this.consume().value as "+" | "-";
      const next = this.parseTerm();
      value = op === "+" ? value + next : value - next;
    }
    return value;
  }

  private parseTerm(): number {
    let value = this.parseFactor();
    while (this.isOp("*") || this.isOp("/") || this.isOp("%")) {
      const op = this.consume().value as "*" | "/" | "%";
      const next = this.parseFactor();
      if ((op === "/" || op === "%") && next === 0) {
        throw new Error(op === "/" ? "Division by zero" : "Modulo by zero");
      }
      value = op === "*" ? value * next : op === "/" ? value / next : value % next;
    }
    return value;
  }

  private parseFactor(): number {
    const base = this.parseUnary();
    if (this.isOp("^")) {
      this.consume();
      const exponent = this.parseFactor(); // right-associative
      return base ** exponent;
    }
    return base;
  }

  private parseUnary(): number {
    if (this.isOp("-")) {
      this.consume();
      return -this.parseUnary();
    }
    if (this.isOp("+")) {
      this.consume();
      return this.parseUnary();
    }
    return this.parsePrimary();
  }

  private parsePrimary(): number {
    const token = this.peek();
    if (!token) throw new Error("Expression ended unexpectedly");
    if (token.kind === "num") {
      this.consume();
      return token.value;
    }
    if (token.kind === "name") {
      this.consume();
      if (this.isOp("(")) {
        this.consume();
        const args: number[] = [];
        if (!this.isOp(")")) {
          args.push(this.parseExpression());
          while (this.isOp(",")) {
            this.consume();
            args.push(this.parseExpression());
          }
        }
        this.consume(")");
        const fn = FUNCTIONS[token.value.toLowerCase()];
        if (!fn) throw new Error(`Unknown function "${token.value}"`);
        return fn(...args);
      }
      if (Object.prototype.hasOwnProperty.call(this.vars, token.value)) {
        return this.vars[token.value];
      }
      throw new Error(`Unknown variable "${token.value}"`);
    }
    if (this.isOp("(")) {
      this.consume();
      const value = this.parseExpression();
      this.consume(")");
      return value;
    }
    throw new Error("Unexpected token in expression");
  }

  expectEnd(): void {
    if (this.position < this.tokens.length) {
      throw new Error("Unexpected extra input in expression");
    }
  }
}

export function evaluateMath(
  expression: string,
  vars: Record<string, number> = {}
): number {
  const tokens = tokenize(expression);
  if (!tokens.length) throw new Error("Empty expression");
  const parser = new Parser(tokens, vars);
  const value = parser.parseExpression();
  parser.expectEnd();
  if (Number.isNaN(value)) throw new Error("Result is not a number");
  if (!Number.isFinite(value)) throw new Error("Result is infinite");
  return value;
}

export const MATH_FUNCTIONS = Object.keys(FUNCTIONS);
