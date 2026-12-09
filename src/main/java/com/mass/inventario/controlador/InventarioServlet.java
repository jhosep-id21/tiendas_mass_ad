package com.mass.inventario.controlador;

import com.google.gson.Gson;
import com.google.gson.JsonParseException;
import com.mass.inventario.dao.InventarioDAO;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.sql.SQLException;
import java.util.Locale;
import java.util.Map;

@WebServlet("/api/inventario")
public final class InventarioServlet extends HttpServlet {
    private final InventarioDAO dao = new InventarioDAO();
    private final Gson json = new Gson();

    private record Solicitud(int lotId, String type, String origin, int quantity, String reason) {}

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        try {
            responder(resp, 200, dao.consultar(usuarioDemo() > 0));
        } catch (SQLException ex) {
            errorBD(resp, ex);
        }
    }

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        int usuario = usuarioDemo();
        if (usuario <= 0) {
            responder(resp, 403, Map.of("message", "Los movimientos están deshabilitados."));
            return;
        }
        if (req.getContentType() == null
                || !"application/json".equalsIgnoreCase(req.getContentType().split(";", 2)[0].trim())) {
            responder(resp, 415, Map.of("message", "Se requiere application/json."));
            return;
        }
        req.setCharacterEncoding("UTF-8");
        StringBuilder cuerpo = new StringBuilder();
        var lector = req.getReader();
        for (int c; cuerpo.length() < 2049 && (c = lector.read()) != -1;) cuerpo.append((char) c);
        if (cuerpo.length() > 2048) {
            responder(resp, 413, Map.of("message", "La solicitud supera el tamaño permitido."));
            return;
        }
        Solicitud datos;
        try {
            datos = json.fromJson(cuerpo.toString(), Solicitud.class);
        } catch (JsonParseException ex) {
            datos = null;
        }
        if (datos == null || datos.lotId() <= 0 || datos.quantity() <= 0
                || !("retiro".equals(datos.type()) || "traslado".equals(datos.type())
                    || "devolucion".equals(datos.type()))) {
            responder(resp, 400, Map.of("message", "Revisa el lote, la operación y la cantidad."));
            return;
        }
        boolean retiro = "retiro".equals(datos.type());
        boolean devolucion = "devolucion".equals(datos.type());
        String origen = retiro ? datos.origin() : (devolucion ? "sala" : "almacen");
        String destino = retiro ? "MERMA" : (devolucion ? "ALMACEN" : "SALA");
        String motivo = datos.reason() == null ? "" : datos.reason().strip();
        if (retiro && (!("almacen".equals(origen) || "sala".equals(origen))
                || motivo.isEmpty() || motivo.length() > 100)) {
            responder(resp, 400, Map.of("message", "Indica una ubicación y un motivo de hasta 100 caracteres."));
            return;
        }
        try {
            if (!dao.registrar(datos.lotId(), usuario, retiro, origen.toUpperCase(Locale.ROOT),
                    destino, datos.quantity(), motivo)) {
                responder(resp, 409, Map.of("message", "El lote no tiene stock suficiente en esa ubicación."));
                return;
            }
            resp.setStatus(204);
        } catch (SQLException ex) {
            errorBD(resp, ex);
        }
    }

    private int usuarioDemo() {
        String id = System.getenv("MASS_DEMO_USER_ID");
        if (id == null) return 0;
        try {
            return Integer.parseInt(id);
        } catch (NumberFormatException ex) {
            return 0;
        }
    }

    private void errorBD(HttpServletResponse resp, SQLException ex) throws IOException {
        log("Operación de inventario fallida. SQLState=" + ex.getSQLState()
                + ", código=" + ex.getErrorCode());
        responder(resp, 503, Map.of("message", "MySQL no está disponible o falta inicializar el esquema."));
    }

    private void responder(HttpServletResponse resp, int estado, Object datos) throws IOException {
        resp.setStatus(estado);
        resp.setContentType("application/json;charset=UTF-8");
        resp.setHeader("Cache-Control", "no-store");
        json.toJson(datos, resp.getWriter());
    }
}

