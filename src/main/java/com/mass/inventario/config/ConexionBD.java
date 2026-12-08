package com.mass.inventario.config;

import com.mysql.cj.jdbc.MysqlDataSource;
import java.sql.Connection;
import java.sql.SQLException;

public final class ConexionBD {

    private ConexionBD() {
    }

    public static Connection obtenerConexion() throws SQLException {
        String url = System.getenv("MASS_DB_URL");
        String usuario = System.getenv("MASS_DB_USER");
        String clave = System.getenv("MASS_DB_PASS");

        if (url == null || !url.startsWith("jdbc:mysql://")
                || usuario == null || usuario.isBlank() || clave == null) {
            throw new SQLException(
                    "Configura MASS_DB_URL, MASS_DB_USER y MASS_DB_PASS en el entorno del servidor."
            );
        }

        MysqlDataSource origen = new MysqlDataSource();
        origen.setURL(url);
        return origen.getConnection(usuario, clave);
    }
}
