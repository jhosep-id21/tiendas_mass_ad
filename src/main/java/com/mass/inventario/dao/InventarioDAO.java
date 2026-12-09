package com.mass.inventario.dao;

import com.mass.inventario.config.ConexionBD;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

public final class InventarioDAO {
    private static final ZoneId LIMA = ZoneId.of("America/Lima");

    public record Lote(int id, String code, String product, Long expiration, int almacen, int sala) {}
    public record Movimiento(String code, String product, String type, String origin, String destination,
                             int quantity, String reason, long date) {}
    public record Inventario(List<Lote> lots, List<Movimiento> movements, boolean editable) {}

    public Inventario consultar(boolean editable) throws SQLException {
        String lotes = """
            SELECT l.id_lote, l.codigo_lote, p.nombre, l.fecha_vencimiento,
                   COALESCE(a.cantidad, 0), COALESCE(s.cantidad, 0)
            FROM lote l JOIN producto p ON p.id_producto = l.id_producto
            LEFT JOIN existencia a ON a.id_lote = l.id_lote AND a.ubicacion = 'ALMACEN'
            LEFT JOIN existencia s ON s.id_lote = l.id_lote AND s.ubicacion = 'SALA'
            ORDER BY p.nombre, l.codigo_lote
            """;
        String historial = """
            SELECT l.codigo_lote, p.nombre, h.tipo, h.origen, h.destino, h.cantidad, h.motivo, h.fecha
            FROM (
                SELECT id_lote,
                       CASE WHEN ubicacion_origen = 'SALA' AND ubicacion_destino = 'ALMACEN'
                            THEN 'devolucion' ELSE 'traslado' END AS tipo,
                       ubicacion_origen AS origen, ubicacion_destino AS destino,
                       cantidad, NULL AS motivo, fecha, id_movimiento AS id
                FROM movimiento WHERE tipo = 'TRASLADO'
                UNION ALL
                SELECT id_lote, 'retiro', ubicacion, 'MERMA', cantidad, motivo, fecha, id_retiro
                FROM retiro
            ) h JOIN lote l ON l.id_lote = h.id_lote
                JOIN producto p ON p.id_producto = l.id_producto
            ORDER BY h.fecha DESC, h.tipo, h.id DESC
            """;
        List<Lote> stock = new ArrayList<>();
        List<Movimiento> movimientos = new ArrayList<>();
        try (Connection cn = ConexionBD.obtenerConexion()) {
            cn.setTransactionIsolation(Connection.TRANSACTION_REPEATABLE_READ);
            cn.setAutoCommit(false);
            try (var consulta = cn.prepareStatement(lotes); var filas = consulta.executeQuery()) {
                while (filas.next()) {
                    var fecha = filas.getObject(4, LocalDate.class);
                    Long vencimiento = fecha == null ? null
                            : fecha.atStartOfDay(LIMA).toInstant().toEpochMilli();
                    stock.add(new Lote(filas.getInt(1), filas.getString(2), filas.getString(3),
                            vencimiento, filas.getInt(5), filas.getInt(6)));
                }
            }
            try (var consulta = cn.prepareStatement(historial); var filas = consulta.executeQuery()) {
                while (filas.next()) {
                    movimientos.add(new Movimiento(filas.getString(1), filas.getString(2),
                            filas.getString(3), filas.getString(4).toLowerCase(java.util.Locale.ROOT),
                            filas.getString(5),
                            filas.getInt(6), filas.getString(7), filas.getTimestamp(8).getTime()));
                }
            }
            cn.commit();
        }
        return new Inventario(stock, movimientos, editable);
    }

    public boolean registrar(int lote, int usuario, boolean retiro, String origen, String destino,
                             int cantidad,
                             String motivo) throws SQLException {
        String descontar = """
            UPDATE existencia SET cantidad = cantidad - ?
            WHERE id_lote = ? AND ubicacion = ? AND cantidad >= ?
            """;
        try (Connection cn = ConexionBD.obtenerConexion()) {
            cn.setAutoCommit(false);
            try {
                // Bloquea el lote para que los traslados en ambos sentidos se ejecuten en orden.
                try (var consulta = cn.prepareStatement("SELECT id_lote FROM lote WHERE id_lote = ? FOR UPDATE")) {
                    consulta.setInt(1, lote);
                    try (var fila = consulta.executeQuery()) {
                        if (!fila.next()) {
                            cn.rollback();
                            return false;
                        }
                    }
                }
                if (ejecutar(cn, descontar, cantidad, lote, origen, cantidad) == 0) {
                    cn.rollback();
                    return false;
                }
                if (retiro) {
                    ejecutar(cn, """
                        INSERT INTO retiro (id_lote, id_usuario, ubicacion, cantidad, motivo)
                        VALUES (?, ?, ?, ?, ?)
                        """, lote, usuario, origen, cantidad, motivo);
                } else {
                    ejecutar(cn, """
                        INSERT INTO existencia (id_lote, ubicacion, cantidad) VALUES (?, ?, ?)
                        ON DUPLICATE KEY UPDATE cantidad = cantidad + ?
                        """, lote, destino, cantidad, cantidad);
                }
                ejecutar(cn, """
                    INSERT INTO movimiento (id_lote, id_usuario, tipo, ubicacion_origen,
                                            ubicacion_destino, cantidad)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """, lote, usuario, retiro ? "RETIRO" : "TRASLADO", origen,
                        destino, cantidad);
                cn.commit();
                return true;
            } catch (SQLException ex) {
                try {
                    cn.rollback();
                } catch (SQLException rollback) {
                    ex.addSuppressed(rollback);
                }
                throw ex;
            }
        }
    }

    private int ejecutar(Connection cn, String sql, Object... parametros) throws SQLException {
        try (PreparedStatement consulta = cn.prepareStatement(sql)) {
            for (int i = 0; i < parametros.length; i++) {
                consulta.setObject(i + 1, parametros[i]);
            }
            return consulta.executeUpdate();
        }
    }
}
