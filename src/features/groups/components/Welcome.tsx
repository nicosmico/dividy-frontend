import { Gift, Plus, Smartphone, UserRoundX } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';

import { HelpLink } from '@/components/help-link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FaqItem, QUESTIONS } from '@/features/faq';
import {
  buildExampleGroup,
  LazyExplanationPlayer,
} from '@/features/explanation';

/** Why it is safe to try Divizy (decision 234): true to the FAQ and ADR 0012. */
const STRENGTHS = [
  { icon: Gift, text: 'Gratis, sin anuncios' },
  { icon: UserRoundX, text: 'Sin cuentas ni registro' },
  { icon: Smartphone, text: 'Tus grupos se quedan en tu teléfono' },
] as const;

const WELCOME_QUESTIONS = ['datos', 'compartir', 'costo'];

/**
 * "Mis grupos" without groups (decision 90): the animated example of how
 * Divizy computes who owes whom. The example is a real group built in memory
 * with the domain; it is never saved.
 */
export function Welcome() {
  const example = useMemo(() => buildExampleGroup(), []);
  return (
    <div className='grid gap-4'>
      {/* The button first: the animated example is tall, and below it the
          button ended up under the browser's bottom bar on a phone. */}
      <div className='grid gap-1'>
        <h1 className='text-2xl font-extrabold tracking-tight'>
          Divide gastos sin enredos
        </h1>
        <p className='text-muted-foreground'>
          Anota quién pagó qué y Divizy te dice quién le transfiere a quién.
        </p>
      </div>
      <div className='grid gap-2'>
        <Button asChild size='lg'>
          <Link to='/groups/new'>
            <Plus aria-hidden='true' /> Crear mi primer grupo
          </Link>
        </Button>
        <ul
          aria-label='Por qué Divizy'
          className='mt-2 grid gap-2 text-sm text-foreground'
        >
          {STRENGTHS.map(({ icon: Icon, text }) => (
            <li key={text} className='flex items-center gap-2.5'>
              <Icon
                aria-hidden='true'
                className='size-4 shrink-0 text-muted-foreground'
              />
              {text}
            </li>
          ))}
        </ul>
        <p className='text-sm text-muted-foreground'>
          Pesos, dólares, euros y más.{' '}
          <HelpLink to='/preguntas#datos' className='inline'>
            ¿Dónde se guardan mis datos?
          </HelpLink>
        </p>
      </div>
      <h2 className='mt-2 text-sm font-semibold'>
        Así se calcula, con un ejemplo:
      </h2>
      <Card className='gap-3 rounded-card p-4'>
        <LazyExplanationPlayer
          group={example}
          settleAtEnd
          label='Ejemplo animado: un asado entre Ana, Beto y Carla'
        />
      </Card>
      <h2 className='mt-2 text-sm font-semibold'>Preguntas frecuentes</h2>
      <div className='grid gap-2'>
        {QUESTIONS.filter((q) => WELCOME_QUESTIONS.includes(q.id)).map(
          (item) => (
            <FaqItem key={item.id} item={item} />
          )
        )}
        <HelpLink to='/preguntas'>Ver todas las preguntas</HelpLink>
      </div>
    </div>
  );
}
