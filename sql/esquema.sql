-- Ejecutar dentro de la base asignada en Filess.io.

CREATE TABLE IF NOT EXISTS usuario (
  id_usuario INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  rol ENUM('ADMIN','SUPERVISORA','COLABORADOR') NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS producto (
  id_producto INT AUTO_INCREMENT PRIMARY KEY,
  codigo VARCHAR(30) NOT NULL UNIQUE,
  nombre VARCHAR(120) NOT NULL,
  unidad VARCHAR(20) NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS solicitud (
  id_solicitud INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario INT NOT NULL,
  fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado ENUM('PENDIENTE','PARCIAL','ATENDIDA') NOT NULL DEFAULT 'PENDIENTE',

  FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS detalle_solicitud (
  id_detalle INT AUTO_INCREMENT PRIMARY KEY,
  id_solicitud INT NOT NULL,
  id_producto INT NOT NULL,
  cantidad INT NOT NULL CHECK (cantidad > 0),
  FOREIGN KEY (id_solicitud) REFERENCES solicitud(id_solicitud),
  FOREIGN KEY (id_producto) REFERENCES producto(id_producto)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS recepcion (
  id_recepcion INT AUTO_INCREMENT PRIMARY KEY,
  id_solicitud INT NULL,
  id_usuario INT NOT NULL,
  fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado ENUM('CONFORME','CON_INCIDENCIA','PENDIENTE') NOT NULL,
  observaciones TEXT NULL,
  FOREIGN KEY (id_solicitud) REFERENCES solicitud(id_solicitud),
  FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS lote (
  id_lote INT AUTO_INCREMENT PRIMARY KEY,
  id_producto INT NOT NULL,
  id_recepcion INT NULL,
  codigo_lote VARCHAR(50) NOT NULL,
  fecha_ingreso DATE NOT NULL,
  fecha_vencimiento DATE NULL,
  UNIQUE (id_producto, codigo_lote),
  FOREIGN KEY (id_producto) REFERENCES producto(id_producto),
  FOREIGN KEY (id_recepcion) REFERENCES recepcion(id_recepcion)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS existencia (
  id_existencia INT AUTO_INCREMENT PRIMARY KEY,
  id_lote INT NOT NULL,
  ubicacion ENUM('ALMACEN','SALA') NOT NULL,
  cantidad INT NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  UNIQUE (id_lote, ubicacion),
  FOREIGN KEY (id_lote) REFERENCES lote(id_lote)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS movimiento (
  id_movimiento INT AUTO_INCREMENT PRIMARY KEY,
  id_lote INT NOT NULL,
  id_usuario INT NOT NULL,
  id_recepcion INT NULL,
  tipo ENUM('ENTRADA','TRASLADO','RETIRO','AJUSTE') NOT NULL,
  ubicacion_origen ENUM('PROVEEDOR','ALMACEN','SALA') NULL,
  ubicacion_destino ENUM('ALMACEN','SALA','MERMA') NULL,
  cantidad INT NOT NULL CHECK (cantidad > 0),
  fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_lote) REFERENCES lote(id_lote),
  FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario),
  FOREIGN KEY (id_recepcion) REFERENCES recepcion(id_recepcion)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS incidencia (
  id_incidencia INT AUTO_INCREMENT PRIMARY KEY,
  id_recepcion INT NULL,
  id_lote INT NULL,

  id_usuario INT NOT NULL,
  tipo ENUM('FALTANTE','SOBRANTE','DANO','DIFERENCIA_CONTEO') NOT NULL,
  detalle TEXT NOT NULL,
  cantidad INT NOT NULL CHECK (cantidad >= 0),
  fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_recepcion) REFERENCES recepcion(id_recepcion),
  FOREIGN KEY (id_lote) REFERENCES lote(id_lote),
  FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS retiro (
  id_retiro INT AUTO_INCREMENT PRIMARY KEY,
  id_lote INT NOT NULL,
  id_usuario INT NOT NULL,
  ubicacion ENUM('ALMACEN','SALA') NOT NULL,
  cantidad INT NOT NULL CHECK (cantidad > 0),
  motivo VARCHAR(100) NOT NULL,
  fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_lote) REFERENCES lote(id_lote),
  FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
