import { GraphQLError, Kind } from 'graphql';
import type { ASTVisitor, SelectionSetNode, ValidationContext } from 'graphql';

/**
 * P5-03: una consulta con N alias generaba N llamadas a la API REST.
 * Esta regla de validacion corre antes de ejecutar y rechaza las consultas con demasiados
 * campos raiz (alias incluidos, tambien dentro de fragmentos) o demasiado profundas.
 */
export const MAX_CAMPOS_RAIZ = 5;
export const MAX_PROFUNDIDAD = 4;

function camposRaiz(ctx: ValidationContext, sel: SelectionSetNode, vistos: Set<string>): number {
  let total = 0;
  for (const s of sel.selections) {
    if (s.kind === Kind.FIELD) {
      if (!s.name.value.startsWith('__')) total += 1;
    } else if (s.kind === Kind.INLINE_FRAGMENT) {
      total += camposRaiz(ctx, s.selectionSet, vistos);
    } else if (!vistos.has(s.name.value)) {
      vistos.add(s.name.value);
      const fragmento = ctx.getFragment(s.name.value);
      if (fragmento) total += camposRaiz(ctx, fragmento.selectionSet, vistos);
    }
  }
  return total;
}

function profundidad(ctx: ValidationContext, sel: SelectionSetNode | undefined, vistos: Set<string>): number {
  if (!sel) return 0;
  let maxima = 0;
  for (const s of sel.selections) {
    let p = 0;
    if (s.kind === Kind.FIELD) {
      if (s.name.value.startsWith('__')) continue; // introspeccion: la controla GRAPHQL_PLAYGROUND
      p = 1 + profundidad(ctx, s.selectionSet, vistos);
    } else if (s.kind === Kind.INLINE_FRAGMENT) {
      p = profundidad(ctx, s.selectionSet, vistos);
    } else if (!vistos.has(s.name.value)) {
      const fragmento = ctx.getFragment(s.name.value);
      p = fragmento ? profundidad(ctx, fragmento.selectionSet, new Set([...vistos, s.name.value])) : 0;
    }
    maxima = Math.max(maxima, p);
  }
  return maxima;
}

export function limiteDeConsulta(ctx: ValidationContext): ASTVisitor {
  return {
    OperationDefinition(nodo) {
      const raiz = camposRaiz(ctx, nodo.selectionSet, new Set());
      if (raiz > MAX_CAMPOS_RAIZ) {
        ctx.reportError(
          new GraphQLError(`La consulta pide ${raiz} campos raiz; el maximo es ${MAX_CAMPOS_RAIZ}`, {
            nodes: [nodo],
            extensions: { code: 'QUERY_TOO_COMPLEX' },
          }),
        );
      }
      const p = profundidad(ctx, nodo.selectionSet, new Set());
      if (p > MAX_PROFUNDIDAD) {
        ctx.reportError(
          new GraphQLError(`La consulta tiene profundidad ${p}; el maximo es ${MAX_PROFUNDIDAD}`, {
            nodes: [nodo],
            extensions: { code: 'QUERY_TOO_COMPLEX' },
          }),
        );
      }
    },
  };
}
