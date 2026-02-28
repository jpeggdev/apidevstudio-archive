use serde::{Deserialize, Deserializer, Serialize};

/// Deserialize a double Option: missing key = None, explicit null = Some(None),
/// present value = Some(Some(value)).
fn deserialize_double_option<'de, T, D>(deserializer: D) -> Result<Option<Option<T>>, D::Error>
where
    T: Deserialize<'de>,
    D: Deserializer<'de>,
{
    Ok(Some(Option::deserialize(deserializer)?))
}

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

/// Data for updating an existing environment (all fields optional).
/// `project_id` uses `Option<Option<String>>`: `None` means "don't change",
/// `Some(None)` means "set to global", `Some(Some(id))` means "set to project".
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct UpdateEnvironmentData {
    pub name: Option<String>,
    pub variables: Option<Vec<Variable>>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    pub project_id: Option<Option<String>>,
}
