import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  /**
   * Devuelve el mensaje de bienvenida del endpoint raíz.
   *
   * @returns El mensaje de bienvenida.
   */
  getHello(): string {
    return 'Hello World!';
  }
}
