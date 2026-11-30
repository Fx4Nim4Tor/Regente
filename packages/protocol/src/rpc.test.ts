import { describe, expect, it } from 'vitest';
import { ExitCode } from './exit-codes.ts';
import { newId } from './ids.ts';
import {
  METHODS,
  METHOD_NAMES,
  RpcErrorCode,
  RpcResponse,
  buildRequest,
  errorResponse,
  exitCodeForError,
  parseRequest,
} from './rpc.ts';

const auth = { node: newId('node'), token: 'a'.repeat(64) };

describe('parseRequest', () => {
  it('aceita um ask válido com auth e aplica defaults', () => {
    const r = parseRequest(buildRequest(1, 'ask', { to: 'Dev', text: 'oi' }, auth));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.request.method).toBe('ask');
      expect(r.request.auth).toEqual(auth);
    }
  });

  it('aplica o default de reply.status = ok', () => {
    const r = parseRequest(buildRequest('r1', 'reply', { corr: newId('message'), text: 'feito' }));
    expect(r.ok && r.request.params).toMatchObject({ status: 'ok' });
  });

  it('trata params ausente como objeto vazio', () => {
    expect(parseRequest({ jsonrpc: '2.0', id: 1, method: 'list' }).ok).toBe(true);
  });

  it('recusa método desconhecido', () => {
    const r = parseRequest({ jsonrpc: '2.0', id: 7, method: 'rm', params: {} });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.response).toMatchObject({ id: 7, error: { code: RpcErrorCode.METHOD_NOT_FOUND } });
  });

  it('recusa parâmetros inválidos e extras', () => {
    const bad = [
      { method: 'ask', params: { to: '', text: 'x' } },
      { method: 'ask', params: { to: 'Dev', text: 'x', evil: true } },
      { method: 'wait', params: { id: 'm_x', timeout_ms: 10 } },
      { method: 'wait', params: { id: newId('message'), timeout_ms: -1 } },
      { method: 'hook', params: { event: 'PreToolUse', payload: {} } },
    ];
    for (const b of bad) {
      const r = parseRequest({ jsonrpc: '2.0', id: 1, ...b });
      expect(r.ok, JSON.stringify(b)).toBe(false);
      if (!r.ok) expect(r.response.error.code).toBe(RpcErrorCode.INVALID_PARAMS);
    }
  });

  it('recusa token mal formado como requisição inválida', () => {
    const r = parseRequest({ jsonrpc: '2.0', id: 3, method: 'list', auth: { node: auth.node, token: 'curto' } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.response).toMatchObject({ id: 3, error: { code: RpcErrorCode.INVALID_REQUEST } });
  });

  it('recusa JSON que não é JSON-RPC', () => {
    for (const raw of [null, 42, 'x', {}, { jsonrpc: '1.0', id: 1, method: 'list' }]) {
      const r = parseRequest(raw);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.response.error.code).toBe(RpcErrorCode.INVALID_REQUEST);
    }
  });
});

describe('catálogo de métodos', () => {
  it('cobre os métodos do MVP da tarefa 3, as notas da L6, os portais da C4 os anexos da C5 e as pastas da H8, as ordens da H20, os apps de criação da H25 e o Mestre e o cofre da H32', () => {
    expect(METHOD_NAMES.sort()).toEqual(
      ['ask', 'hook', 'inbox.list', 'inbox.read', 'inbox.wait', 'list', 'orders', 'note.list', 'note.read', 'note.write', 'attach.list', 'attach.read', 'folder.list', 'folder.read', 'portal.do', 'portal.list', 'reply', 'say', 'status.set', 'wait', 'whoami', 'craft.linked', 'craft.open', 'team.propose', 'team.show', 'vault.list', 'vault.read', 'vault.write', 'vault.search'].sort(),
    );
  });

  it('todo método tem schema de params e de result', () => {
    for (const name of METHOD_NAMES) {
      expect(METHODS[name].params, name).toBeDefined();
      expect(METHODS[name].result, name).toBeDefined();
    }
  });
});

describe('erros e códigos de saída', () => {
  it('mapeia cada erro do Regente para o código de saída documentado', () => {
    expect(exitCodeForError(RpcErrorCode.TIMEOUT)).toBe(ExitCode.TIMEOUT);
    expect(exitCodeForError(RpcErrorCode.NOT_FOUND)).toBe(ExitCode.TARGET_NOT_FOUND);
    expect(exitCodeForError(RpcErrorCode.UNAUTHORIZED)).toBe(ExitCode.PERMISSION_DENIED);
    expect(exitCodeForError(RpcErrorCode.FORBIDDEN)).toBe(ExitCode.PERMISSION_DENIED);
    expect(exitCodeForError(RpcErrorCode.GONE)).toBe(ExitCode.TARGET_GONE);
    expect(exitCodeForError(RpcErrorCode.REJECTED)).toBe(ExitCode.REJECTED);
    expect(exitCodeForError(RpcErrorCode.REMOTE_ERROR)).toBe(ExitCode.REMOTE_ERROR);
    expect(exitCodeForError(RpcErrorCode.INVALID_PARAMS)).toBe(ExitCode.USAGE);
    expect(exitCodeForError(-1)).toBe(ExitCode.INTERNAL);
  });

  it('todo RpcErrorCode tem mapeamento explícito', () => {
    for (const code of Object.values(RpcErrorCode)) {
      expect(exitCodeForError(code), String(code)).not.toBeUndefined();
    }
  });

  it('respostas de erro seguem o schema', () => {
    const e = errorResponse(1, RpcErrorCode.TIMEOUT, 'prazo esgotado', { id: newId('message') });
    expect(RpcResponse.safeParse(e).success).toBe(true);
  });
});
