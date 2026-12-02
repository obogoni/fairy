import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import type { RefusalReason } from '../../../shared/session.js';
import { fetchRefusal } from './api.js';
import { LockMark } from '../../common/brand.js';

interface RefusalText {
  title: string;
  before: string;
  after: string;
  next: string;
}

/** The drawn refusal (capture 02) and the two undrawn ones (AD-004). */
const TEXTS: Record<RefusalReason, RefusalText> = {
  not_invited: {
    title: 'Este e-mail não tem convite',
    before: 'Você entrou como ',
    after: '. O Siso funciona só com convite, então nada foi criado.',
    next: 'Entre com o e-mail em que recebeu o convite. Se não recebeu, peça um a quem te apresentou o Siso.',
  },
  unverified_address: {
    title: 'Não conseguimos confirmar este e-mail',
    before: 'Você entrou como ',
    after: '. O Google não confirmou que este endereço é seu, então nada foi criado.',
    next: 'Entre com uma conta Gmail ou com um e-mail de empresa confirmado pelo Google. Se precisar, fale com quem te apresentou o Siso.',
  },
  invitation_taken: {
    title: 'Este convite já foi usado',
    before: 'Você entrou como ',
    after: '. O convite deste e-mail já foi aceito por outra conta Google, então nada mudou.',
    next: 'Entre com a conta Google que você usou da primeira vez. Se não tem mais acesso a ela, fale com quem te apresentou o Siso.',
  },
};

/**
 * Acesso recusado (captures 02 and 22). The reason and address are read once from the server,
 * which forgets them (AD-003); a reload finds nothing and shows Entrar.
 */
export function RefusalPage() {
  const refusal = useQuery({
    queryKey: ['refusal'],
    queryFn: fetchRefusal,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  if (refusal.isPending) {
    return (
      <main className="screen">
        <p role="status">Carregando…</p>
      </main>
    );
  }
  if (refusal.isError) {
    return <Navigate to="/entrar" replace />;
  }
  const text = TEXTS[refusal.data.reason];
  return (
    <main className="screen screen--split">
      <div className="refusal">
        <div className="refusal__icon">
          <LockMark />
        </div>
        <h1 className="title">{text.title}</h1>
        <p className="lead">
          {text.before}
          <strong>{refusal.data.email}</strong>
          {text.after}
        </p>
        <div className="card refusal__next">
          <p className="refusal__next-title">O que fazer agora</p>
          <p className="refusal__next-body">{text.next}</p>
        </div>
      </div>
      <a className="button button--primary" href="/auth/google">
        Entrar com outra conta
      </a>
    </main>
  );
}
