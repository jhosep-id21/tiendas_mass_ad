package com.mass.inventario.config;

import com.mysql.cj.jdbc.MysqlDataSource;
import java.sql.Connection;
import java.sql.SQLException;

public final class ConexionBD {

    private ConexionBD() {
    }

    public static Connection obtenerConexion() throws SQLException {
        String url = System.getenv("jdbc:mysql://w0ezmn.h.filess.io:3307/bd_tiendasmass_ad_singmileit?sslMode=VERIFY_IDENTITY");
        String usuario = System.getenv("bd_tiendasmass_ad_singmileit");
        String clave = System.getenv("ff778e35c5249e9c3a2d90cdbf0d854ef06fd954");

        if (url == null || !url.startsWith("jdbc:mysql://")
                || usuario == null || usuario.isBlank() || clave == null) {
            throw new SQLException(
                    "Configura MASS_DB_URL, MASS_DB_USER y MASS_DB_PASS en el entorno de Tomcat."
            );
        }

        MysqlDataSource origen = new MysqlDataSource();
        origen.setURL(url);
        return origen.getConnection(usuario, clave);
    }
}
