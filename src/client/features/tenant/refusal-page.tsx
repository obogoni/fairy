import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import type { RefusalReason } from '../../../shared/session.js';
import { LockMark } from '../../common/brand.js';
import { refusalQuery } from '../../common/session.js';
import { Button, Card, labelClass, leadClass, screenClass, titleClass } from '../../common/ui.js';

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
  const refusal = useQuery(refusalQuery());
  if (refusal.isPending) {
    return (
      <main className={screenClass.plain}>
        <p role="status">Carregando…</p>
      </main>
    );
  }
  if (refusal.isError) {
    return <Navigate to="/entrar" replace />;
  }
  const text = TEXTS[refusal.data.reason];
  return (
    <main className={screenClass.split}>
      <div className="flex flex-col gap-5 pt-24">
        <div className="flex size-18 items-center justify-center rounded-36 bg-sun-soft">
          <LockMark />
        </div>
        <h1 className={titleClass.page}>{text.title}</h1>
        <p className={leadClass}>
          {text.before}
          <strong className="text-indigo">{refusal.data.email}</strong>
          {text.after}
        </p>
        <Card look="next">
          <p className={labelClass}>O que fazer agora</p>
          <p className="text-15 leading-150 text-muted">{text.next}</p>
        </Card>
      </div>
      <Button variant="primary" href="/auth/google">
        Entrar com outra conta
      </Button>
    </main>
  );
}
