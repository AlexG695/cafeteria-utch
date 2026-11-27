import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { ApiErrorResponseDTO, RequestStatus, UserRole } from '../models/api.models';

export const STATUS_LABELS: Record<RequestStatus, string> = {
  REGISTERED: 'Recibido',
  IN_REVIEW: 'En revisión',
  IN_PROGRESS: 'En preparación',
  ATTENDED: 'Listo para recoger',
  CLOSED: 'Entregado',
  REJECTED: 'Rechazado',
};

export const STATUS_ICONS: Record<RequestStatus, string> = {
  REGISTERED: 'receipt_long',
  IN_REVIEW: 'manage_search',
  IN_PROGRESS: 'soup_kitchen',
  ATTENDED: 'check_circle',
  CLOSED: 'task_alt',
  REJECTED: 'block',
};

export const STATUS_CSS_CLASS: Record<RequestStatus, string> = {
  REGISTERED: 'status-registered',
  IN_REVIEW: 'status-in_review',
  IN_PROGRESS: 'status-in_progress',
  ATTENDED: 'status-attended',
  CLOSED: 'status-closed',
  REJECTED: 'status-rejected',
};

export const ALLOWED_TRANSITIONS: Record<RequestStatus, readonly RequestStatus[]> = {
  REGISTERED: ['IN_REVIEW', 'IN_PROGRESS', 'ATTENDED', 'REJECTED'],
  IN_REVIEW: ['IN_PROGRESS', 'ATTENDED', 'REJECTED'],
  IN_PROGRESS: ['ATTENDED', 'CLOSED', 'REJECTED'],
  ATTENDED: ['CLOSED'],
  CLOSED: [],
  REJECTED: [],
};

export const ROLE_LABELS: Record<UserRole, string> = {
  ROLE_STUDENT: 'Estudiante',
  ROLE_AREA_MANAGER: 'Personal de barra',
  ROLE_ADMIN: 'Administrador',
};

const dateTimeFormatter = new Intl.DateTimeFormat('es-MX', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const mxnFormatter = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const relativeFormatter = new Intl.RelativeTimeFormat('es-MX', { numeric: 'auto' });

export function formatRelativeTime(timestamp: number): string {
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 45) return 'Ahora mismo';
  if (abs < 3600) return relativeFormatter.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return relativeFormatter.format(Math.round(seconds / 3600), 'hour');
  return relativeFormatter.format(Math.round(seconds / 86400), 'day');
}

export function formatMxn(amount: number | null | undefined): string {
  const safe = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  return mxnFormatter.format(safe);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return dateTimeFormatter.format(parsed);
}

export function formatPerformer(performedBy: string | null | undefined): string {
  if (!performedBy) return 'Sistema';
  return performedBy
    .replace('(ROLE_STUDENT)', '(Estudiante)')
    .replace('(ROLE_AREA_MANAGER)', '(Personal de barra)')
    .replace('(ROLE_ADMIN)', '(Administrador)');
}

export function isActiveOrderStatus(status: RequestStatus): boolean {
  return status !== 'CLOSED' && status !== 'REJECTED';
}

export const notBlankValidator: ValidatorFn = (
  control: AbstractControl
): ValidationErrors | null => {
  const value = control.value;
  if (typeof value === 'string' && value.trim().length === 0) {
    return { blank: true };
  }
  return null;
};

export function translateBackendMessage(msg: string): string {
  const normalized = msg.trim();

  if (normalized === 'Initial service request registered by student') {
    return 'Pedido registrado por el estudiante';
  }
  if (normalized.includes('Invalid email or password')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (normalized.includes('Full authentication is required')) {
    return 'Inicia sesión para continuar.';
  }
  if (normalized.includes('area manager is not assigned to this area')) {
    return 'No estás asignado a la barra seleccionada.';
  }
  if (normalized.includes('request belongs to another student')) {
    return 'Este pedido pertenece a otro estudiante.';
  }
  if (normalized.includes('Access denied')) {
    return 'No cuentas con permisos para realizar esta acción.';
  }
  if (normalized.includes('Selected service category does not exist or is inactive')) {
    return 'El producto seleccionado no existe o ya no está disponible.';
  }
  if (normalized.includes('Request description is required')) {
    return 'La descripción o indicaciones del pedido son obligatorias.';
  }
  if (normalized.includes('Comment is required')) {
    return 'El comentario es obligatorio.';
  }
  if (normalized.includes('Student account is inactive')) {
    return 'Tu cuenta de estudiante está inactiva.';
  }
  if (normalized.startsWith('Invalid status transition')) {
    return 'No se puede cambiar el pedido al estado seleccionado.';
  }
  if (normalized.startsWith('Area already exists with name:')) {
    const name = normalized.split(':')[1]?.trim() ?? '';
    return name ? `Ya existe una barra con el nombre "${name}".` : 'Ya existe una barra con ese nombre.';
  }
  if (normalized.startsWith('Area not found')) {
    return 'La barra seleccionada no existe.';
  }
  if (normalized.startsWith('Service request not found')) {
    return 'No se encontró el pedido solicitado.';
  }
  if (normalized.startsWith('Service category not found')) {
    return 'No se encontró el producto solicitado.';
  }
  if (normalized.includes('Email is required')) {
    return 'El correo institucional es obligatorio.';
  }
  if (normalized.includes('Invalid email format')) {
    return 'El formato del correo no es válido.';
  }
  if (normalized.includes('Password is required')) {
    return 'La contraseña es obligatoria.';
  }
  if (normalized.includes('Payment amount cannot be less than total amount')) {
    return 'El monto de pago no puede ser menor al total del pedido.';
  }
  if (normalized.includes('Price is required')) {
    return 'El precio es obligatorio.';
  }
  if (normalized.includes('Price must be greater than or equal to 0.00')) {
    return 'El precio no puede ser negativo.';
  }
  if (normalized.includes('Total amount must be greater than or equal to 0.00')) {
    return 'El total no puede ser negativo.';
  }
  if (normalized.includes('Payment amount must be greater than or equal to 0.00')) {
    return 'El monto de pago no puede ser negativo.';
  }

  return normalized;
}

export function extractApiErrors(error: unknown): string[] {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as Partial<ApiErrorResponseDTO> | null;
    if (body && Array.isArray(body.messages) && body.messages.length > 0) {
      return body.messages.map(translateBackendMessage);
    }
    if (error.status === 0) {
      return ['No hay conexión con el servidor. Verifica que el sistema esté activo en el puerto 8080.'];
    }
    if (error.status === 401) {
      return ['Tu sesión expiró o las credenciales son incorrectas.'];
    }
    if (error.status === 403) {
      return ['No cuentas con permisos para realizar esta acción o consultar este recurso.'];
    }
    if (error.status === 404) {
      return ['No se encontró el registro solicitado.'];
    }
    return [`Error del servidor (${error.status}). Intenta de nuevo.`];
  }
  return ['Ocurrió un error inesperado al procesar la solicitud.'];
}

export function getProductFallbackIcon(name: string, areaName?: string | null): string {
  const haystack = `${name} ${areaName ?? ''}`.toLowerCase();
  if (
    haystack.includes('bebida') ||
    haystack.includes('café') ||
    haystack.includes('cafe') ||
    haystack.includes('refresco') ||
    haystack.includes('agua') ||
    haystack.includes('horchata') ||
    haystack.includes('jugo') ||
    haystack.includes('snack') ||
    haystack.includes('galleta') ||
    haystack.includes('papitas')
  ) {
    return 'local_cafe';
  }
  return 'restaurant';
}

export function compressImageFileToDataUrl(
  file: File,
  maxDimension = 800,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('El archivo seleccionado no es una imagen válida.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('No se pudo procesar la imagen seleccionada.'));
      img.onload = () => {
        const longestSide = Math.max(img.width, img.height);
        const scale = longestSide > maxDimension ? maxDimension / longestSide : 1;
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo inicializar el procesador de imagen.'));
          return;
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const webpDataUrl = canvas.toDataURL('image/webp', quality);
        if (webpDataUrl.startsWith('data:image/webp')) {
          resolve(webpDataUrl);
          return;
        }
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
