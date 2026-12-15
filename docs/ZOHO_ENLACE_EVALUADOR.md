# «Enlace de evaluador» en Presupuestos (15/12/2026)

Cada presupuesto de grupo lleva el enlace del test de nivel para sus alumnos:

```
https://<app>/test-adaptativo?grupo=<ID del presupuesto>
```

`<ID del presupuesto>` es el ID del registro en Zoho (el número largo de la URL de la ficha), no el «ID presupuesto» corto.

## Qué hace la app con el enlace

- Si el presupuesto ya tiene un programa en la app (vinculado a mano o por un enlace anterior), usa ese programa.
- Si no tiene ninguno, lee el presupuesto en Zoho y crea el programa, **abierto**:
  - nombre: «Asunto»;
  - colegio: «Nombre de Empresa» o, si está vacío, el asunto;
  - fechas: «Fecha de llegada» y «Fecha de finalización»;
  - vínculo con el presupuesto, que guarda su ID y su «ID presupuesto».
- Un presupuesto que no existe o no tiene «ID presupuesto» da «grupo no encontrado». El test sigue sin grupo y pregunta por la agencia, como sin enlace.
- Un programa archivado o en borrador tampoco vale, y no se vuelve a crear.
- El enlace con el código de la app (`?grupo=viaje-...-81c8`) sigue funcionando.
- Como cualquier enlace de grupo, solo funciona con `GRUPOS_ACTIVO=1` (hoy, solo en QA).

Código: `programaPorEnlace` en `lib/grupos/datos.ts` y `presupuestoParaGrupo` en `lib/grupos/zoho.ts`.

## En Zoho

### 1. Campo

Hay que crear en Presupuestos un campo de tipo **URL** llamado «Enlace de evaluador». La función usa el nombre de API `Enlace_de_evaluador`: compruébalo en Configuración → Módulos → Presupuestos → el campo.

### 2. Función (sirve para las dos opciones)

En Configuración → Desarrollador → Funciones → Nueva función:

- Nombre: `enlaceEvaluador`
- Argumento: `idPresupuesto` (cadena), asignado al ID del Presupuesto.

```deluge
string standalone.enlaceEvaluador(String idPresupuesto)
{
	// QA. En producción, la URL de la app de producción.
	base = "https://entorno-qa-5.awakelab.world";
	enlace = base + "/test-adaptativo?grupo=" + idPresupuesto;
	resp = zoho.crm.updateRecord("Quotes", idPresupuesto.toLong(), {"Enlace_de_evaluador": enlace});
	info resp;
	if(resp.get("id") != null)
	{
		return "Enlace de evaluador: " + enlace;
	}
	return "No se pudo guardar el enlace: " + resp;
}
```

El enlace solo depende del ID, así que volver a ejecutarla no cambia nada.

### 3a. Opción 1: botón

En Presupuestos → Botones → Nuevo botón, en la ficha (detalle), con la acción «Función» → `enlaceEvaluador`. El mensaje que devuelve la función sale al pulsarlo.

### 3b. Opción 2: al aceptarse el presupuesto

En Configuración → Automatización → Reglas de flujo de trabajo → Nueva regla en Presupuestos:

- Cuándo: al editar, cuando se modifica «Fase de Presupuesto».
- Condición: «Fase de Presupuesto» es *Confirmed*. En el sandbox los valores son Draft, Visado, Delivered, Confirmed, Closed Won…: Carlos V debe decir cuál es «aceptado».
- Acción: Función → `enlaceEvaluador`.

Se pueden tener las dos: la regla lo rellena sola, y el botón sirve para presupuestos ya aceptados o para regenerarlo.
