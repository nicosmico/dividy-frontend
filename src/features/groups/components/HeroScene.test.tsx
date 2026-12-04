import { render } from '@testing-library/react';

import { buildExampleGroup } from '@/features/explanation';
import { HeroScene } from './HeroScene';

describe('HeroScene', () => {
  it('muestra a los tres del ejemplo y la transferencia sugerida, sin que la lean los lectores de pantalla', () => {
    const { container } = render(<HeroScene group={buildExampleGroup()} />);
    const scene = container.firstElementChild as HTMLElement;
    expect(scene).toHaveAttribute('aria-hidden', 'true');
    expect(scene.querySelectorAll('[data-mood]')).toHaveLength(3);
    // In the example only Carla owes (she pays Beto $12.500 and Ana $5.000):
    // she is the only sad one, and the coin is her biggest transfer.
    expect(scene.querySelectorAll('[data-mood="sad"]')).toHaveLength(1);
    expect(scene).toHaveTextContent('$12.500');
  });
});
