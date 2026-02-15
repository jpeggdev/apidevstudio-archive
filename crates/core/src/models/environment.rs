use serde::{Deserialize, Serialize};

/// A single variable within an environment
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Variable {
    pub key: String,
    pub value: String,
    pub is_secret: bool,
    pub enabled: bool,
}

/// An environment containing a set of variables, optionally scoped to a project
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Environment {
    pub id: String,
    pub project_id: Option<String>,
    pub name: String,
    pub variables: Vec<Variable>,
    pub created_at: String,
    pub updated_at: String,
}

/// Data required to create a new environment
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NewEnvironment {
    pub project_id: Option<String>,
    pub name: String,
    pub variables: Vec<Variable>,
}

/// Data for updating an existing environment (all fields optional)
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct UpdateEnvironmentData {
    pub name: Option<String>,
    pub variables: Option<Vec<Variable>>,
}
