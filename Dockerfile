FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
COPY src/ src/
RUN mvn --batch-mode package

FROM tomcat:10.1-jre17-temurin
COPY --from=build /app/target/mass-inventario-1.0-SNAPSHOT.war /usr/local/tomcat/webapps/ROOT.war
EXPOSE 8080
