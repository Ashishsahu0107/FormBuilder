// Safe recursive-descent arithmetic parser (NO eval, NO Function)

type Token =
  | { type: "num"; value: number }
  | { type: "op"; value: string }
  | { type: "paren"; value: "(" | ")" };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = "";
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      const num = parseFloat(numStr);
      if (Number.isNaN(num)) throw new Error(`Invalid number: ${numStr}`);
      tokens.push({ type: "num", value: num });
      continue;
    }
    if (ch === "(" || ch === ")") {
      tokens.push({ type: "paren", value: ch });
      i++;
      continue;
    }
    if (["+", "-", "*", "/", "%"].includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected character in formula: ${ch}`);
  }
  return tokens;
}

function parseExpression(tokens: Token[]): number {
  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }
  function consume(): Token {
    return tokens[pos++];
  }

  function parseExpr(): number {
    let left = parseTerm();
    while (
      peek()?.type === "op" &&
      (peek()?.value === "+" || peek()?.value === "-")
    ) {
      const op = consume().value;
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (
      peek()?.type === "op" &&
      (peek()?.value === "*" || peek()?.value === "/" || peek()?.value === "%")
    ) {
      const op = consume().value;
      const right = parseFactor();
      if (op === "*") left = left * right;
      else if (op === "/") left = right === 0 ? 0 : left / right;
      else left = (left * right) / 100;
    }
    return left;
  }

  function parseFactor(): number {
    const tok = peek();
    if (!tok) throw new Error("Unexpected end of formula");

    if (tok.type === "op" && (tok.value === "-" || tok.value === "+")) {
      consume();
      const val = parseFactor();
      return tok.value === "-" ? -val : val;
    }
    if (tok.type === "num") {
      consume();
      return tok.value;
    }
    if (tok.type === "paren" && tok.value === "(") {
      consume();
      const val = parseExpr();
      if (peek()?.type !== "paren" || peek()?.value !== ")") {
        throw new Error("Mismatched parentheses");
      }
      consume();
      return val;
    }
    throw new Error("Invalid formula syntax");
  }

  const result = parseExpr();
  if (pos < tokens.length) {
    throw new Error("Unexpected trailing tokens in formula");
  }
  return result;
}

export function extractDependencies(formula: string): string[] {
  const deps = new Set<string>();
  const matches = formula.matchAll(
    /\{([a-zA-Z0-9_]+)\}|([a-zA-Z_][a-zA-Z0-9_]*)/g,
  );
  for (const m of matches) {
    const id = m[1] || m[2];
    if (id) deps.add(id);
  }
  return Array.from(deps);
}

export function detectCircularCalculations(
  formulas: Record<string, string>,
): string | null {
  const visiting = new Set<string>();
  const visited = new Set<string>();

  function dfs(fieldId: string): boolean {
    if (visiting.has(fieldId)) return true;
    if (visited.has(fieldId)) return false;
    visiting.add(fieldId);
    const f = formulas[fieldId];
    if (f) {
      for (const dep of extractDependencies(f)) {
        if (formulas[dep] !== undefined && dfs(dep)) return true;
      }
    }
    visiting.delete(fieldId);
    visited.add(fieldId);
    return false;
  }

  for (const id of Object.keys(formulas)) {
    if (dfs(id)) return id;
  }
  return null;
}

export function evaluateFormula(
  formula: string,
  values: Record<string, unknown>,
  fieldNameMap: Record<string, string> = {},
): { value: number; error?: string } {
  if (!formula || !formula.trim()) return { value: 0 };
  try {
    const substituted = formula.replace(
      /\{([a-zA-Z0-9_]+)\}|([a-zA-Z_][a-zA-Z0-9_]*)/g,
      (_match, braced, bare) => {
        const key = braced || bare;
        const resolvedId = fieldNameMap[key] || key;
        const raw = values[resolvedId] ?? values[key];
        const num = Number(raw);
        return Number.isFinite(num) ? String(num) : "0";
      },
    );
    const tokens = tokenize(substituted);
    if (tokens.length === 0) return { value: 0 };
    const value = parseExpression(tokens);
    return { value: Number.isFinite(value) ? Number(value.toFixed(4)) : 0 };
  } catch (err: any) {
    return { value: 0, error: err.message || "Invalid formula" };
  }
}

export function formatCalculatedValue(val: number, currency?: string): string {
  if (!currency) return String(val);
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    }).format(val);
  } catch {
    return `${currency} ${val.toFixed(2)}`;
  }
}
