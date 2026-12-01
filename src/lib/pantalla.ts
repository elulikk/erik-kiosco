// La tablet gira con el atril: cada pantalla se acomoda si está parada (vertical) o acostada (horizontal).
import { useWindowDimensions } from 'react-native';

/** Ancho a partir del cual, acostada, entran dos paneles lado a lado (la tablet del mostrador acostada sí; un celular no). */
const ANCHO_DOS_PANELES = 880;

export function useVertical(): boolean {
  const { width, height } = useWindowDimensions();
  return height > width;
}

/** Pantalla ancha y acostada: catálogo con la ficha al costado, charla con los productos al costado. */
export function useDosPaneles(): boolean {
  const { width, height } = useWindowDimensions();
  return width > height && width >= ANCHO_DOS_PANELES;
}
