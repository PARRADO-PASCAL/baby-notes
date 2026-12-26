package expo.modules.googleauth

import android.accounts.Account
import android.app.Activity
import android.content.Intent
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.AuthorizationResult
import com.google.android.gms.auth.api.identity.ClearTokenRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.Scope
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val REQUEST_CODE = 9417

/**
 * Google authorization with Google Identity Services. The system shows the account and consent
 * screens: the app only ever receives a short-lived access token, never a password.
 */
class GoogleAuthModule : Module() {
  private var pending: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("GoogleAuth")

    /** Without `interactive`, fails with E_CONSENT_REQUIRED instead of showing a screen. */
    AsyncFunction("authorize") { scopes: List<String>, email: String?, interactive: Boolean, promise: Promise ->
      val builder = AuthorizationRequest.builder().setRequestedScopes(scopes.map { Scope(it) })
      if (email != null) builder.setAccount(Account(email, "com.google"))
      else if (interactive) builder.setPrompt(AuthorizationRequest.Prompt.SELECT_ACCOUNT)
      start(builder.build(), interactive, promise)
    }

    /** Google Picker: the user selects files, which grants this app access to them (drive.file). */
    AsyncFunction("pickFiles") { scope: String, email: String, fileIds: String?, mimeTypes: String?, folders: Boolean, promise: Promise ->
      val builder = AuthorizationRequest.builder()
        .setRequestedScopes(listOf(Scope(scope)))
        .setAccount(Account(email, "com.google"))
        .setOptOutIncludingGrantedScopes(true)
        .setPrompt(AuthorizationRequest.Prompt.CONSENT)
        .addResourceParameter(AuthorizationRequest.ResourceParameter.PICKER_OAUTH_TRIGGER, "true")
      if (fileIds != null) builder.addResourceParameter(AuthorizationRequest.ResourceParameter.PICKER_FILE_IDS, fileIds)
      if (mimeTypes != null) builder.addResourceParameter(AuthorizationRequest.ResourceParameter.PICKER_MIMETYPES, mimeTypes)
      if (folders) builder.addResourceParameter(AuthorizationRequest.ResourceParameter.PICKER_ALLOW_FOLDER_SELECTION, "true")
      start(builder.build(), true, promise)
    }

    AsyncFunction("clearToken") { token: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.resolve(null)
      } else {
        Identity.getAuthorizationClient(context)
          .clearToken(ClearTokenRequest.builder().setToken(token).build())
          .addOnCompleteListener { promise.resolve(null) }
      }
      Unit
    }

    OnActivityResult { activity, payload ->
      if (payload.requestCode == REQUEST_CODE) finish(activity, payload.resultCode, payload.data)
    }
  }

  private fun start(request: AuthorizationRequest, interactive: Boolean, promise: Promise) {
    val activity = appContext.currentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "The app is not in the foreground", null)
      return
    }
    Identity.getAuthorizationClient(activity)
      .authorize(request)
      .addOnSuccessListener { result ->
        val intent = result.pendingIntent
        if (!result.hasResolution() || intent == null) {
          answer(result, promise)
        } else if (!interactive) {
          promise.reject("E_CONSENT_REQUIRED", "The user must allow access again", null)
        } else {
          pending?.reject("E_CANCELLED", "Replaced by another request", null)
          pending = promise
          try {
            activity.startIntentSenderForResult(intent.intentSender, REQUEST_CODE, null, 0, 0, 0)
          } catch (error: Exception) {
            pending = null
            promise.reject("E_AUTHORIZATION", error.message, error)
          }
        }
      }
      .addOnFailureListener { error -> promise.reject("E_AUTHORIZATION", error.message, error) }
  }

  private fun finish(activity: Activity, resultCode: Int, data: Intent?) {
    val promise = pending ?: return
    pending = null
    if (resultCode != Activity.RESULT_OK || data == null) {
      promise.reject("E_CANCELLED", "Cancelled", null)
      return
    }
    try {
      answer(Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data), promise)
    } catch (error: Exception) {
      promise.reject("E_AUTHORIZATION", error.message, error)
    }
  }

  private fun answer(result: AuthorizationResult, promise: Promise) {
    val token = result.accessToken
    if (token == null) {
      promise.reject("E_AUTHORIZATION", "Google returned no access token", null)
      return
    }
    val picked = result.tokenResponseParams?.getString("picked_file_ids")
    promise.resolve(mapOf("accessToken" to token, "pickedIds" to (picked?.split(",")?.filter { it.isNotBlank() } ?: emptyList())))
  }
}
