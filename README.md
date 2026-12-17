# IT Asset & Hardware Tracker

A Java Swing desktop application for tracking internal hardware inventory, device models, and availability status against a MySQL database. It separates the Swing UI, domain models, and JDBC data access into distinct MVC/DAO layers.

**[Demo](./demo.gif)**

<p align="center">
  <img src="./demo.gif" alt="IT Asset & Hardware Tracker demo" width="800" />
</p>

## Key Features

- **Asset Inventory Grid:** Loads all records from the `assets` table into a Swing `JTable` (`Asset Tag`, `Device Type`, `Model Name`, `Status`) on startup and after every mutation.
- **Add & Delete Assets:** Prompts for `asset_tag` (required, non-empty), `device_type`, and `model_name` via `JOptionPane` dialogs, defaulting new entries to `Available`; deletes selected rows after a confirmation prompt.
- **Inline Status Updates:** Attaches a `JComboBox` cell editor (`Available`, `In Use`, `Maintenance`, `Retired`) to the Status column and persists changes to MySQL immediately via a `TableModelListener`.
- **Parameterized JDBC Queries:** `AssetDAO` and `EmployeeDAO` execute all SQL statements with `PreparedStatement` over connections from `DatabaseConnection`.

## Architecture & Tech Stack

`MainFrame` (`com.itmanager.view`) renders the Swing interface and delegates persistence to `AssetDAO` (`com.itmanager.dao`), which maps rows to `Asset` (`com.itmanager.model`) and opens JDBC connections through `DatabaseConnection` (`com.itmanager.util`). `Employee` and `EmployeeDAO` mirror this structure for the `employees` table.

- **Frontend / UI:** Java Swing (`javax.swing.JFrame`, Nimbus Look and Feel)
- **Backend / Core:** Java (configured for `javac.source=26` / `javac.target=26` in `nbproject/project.properties`), Apache Ant (`build.xml`)
- **Database / Storage:** MySQL 8.0 via MySQL Connector/J (`mysql-connector-j-26.10.0.jar`)

## Getting Started

### Prerequisites

- JDK 26 (matching `javac.source=26` and `javac.target=26` in `nbproject/project.properties`)
- MySQL Server (listening on `localhost:3306`) and MySQL Workbench or `mysql` CLI
- MySQL Connector/J (`mysql-connector-j-26.10.0.jar`)
- Apache NetBeans (or Apache Ant)

### Local Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/aetshutse/it-asset-tracker.git
   cd it-asset-tracker
   ```
2. Create the database schema by running `database/database_setup.sql` in MySQL:
   ```sql
   SOURCE database/database_setup.sql;
   ```
   This creates the `it_asset_db` database with `employees`, `assets`, and `allocations` tables.
3. Configure database credentials and the JDBC driver path:
   - Update `URL`, `USER`, and `PASSWORD` in `src/com/itmanager/util/DatabaseConnection.java` to match your local MySQL instance (defaults to `jdbc:mysql://localhost:3306/it_asset_db`).
   - Update `file.reference.mysql-connector-j-26.10.0.jar` in `nbproject/project.properties` (or relink the JAR in NetBeans Project Properties) to point to your local Connector/J JAR.
4. Build and run:
   - In NetBeans: open the project and run `com.itmanager.view.MainFrame` (or Clean and Build to produce `dist/ITAssetTracker.jar`).
   - With Ant:
     ```bash
     ant jar
     ```

## Checks & Testing

- **Automated tests:** None currently exist (`test/` is not present in the repository, and no CI workflow is configured).
- **Database connection check:** Run `DatabaseConnection.main` (`src/com/itmanager/util/DatabaseConnection.java`) to verify JDBC connectivity to `it_asset_db` before launching the UI.

## Limitations & Future Improvements

- **Hardcoded credentials and driver path:** `DatabaseConnection.java` stores the MySQL URL, username, and password as static constants, and `nbproject/project.properties` points to an absolute local path for `mysql-connector-j-26.10.0.jar`; a production setup would externalize credentials to environment variables or a properties file and manage dependencies via Maven or Gradle.
- **Unwired schema tables:** `Employee`, `EmployeeDAO`, and the `employees` / `allocations` tables in `database/database_setup.sql` are implemented at the data/schema layer but not yet exposed in `MainFrame`.
- **Silent DAO error handling:** `AssetDAO` and `EmployeeDAO` log `SQLException` stack traces to stderr without surfacing failure details or input length validation (`VARCHAR(50)` / `VARCHAR(100)`) to the UI.
