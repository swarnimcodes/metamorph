package com.smarniw.metamorph

import android.content.Context
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.HapticFeedbackConstants
import android.webkit.JavascriptInterface
import android.webkit.WebView

/**
 * The phone's own haptics for the web page: reached as `window.MetamorphHaptics.perform(kind)` (see
 * src/lib/haptics.ts). Where the vibration motor can play the standard primitives (a crisp click, a deep thud) they
 * are used at a firm strength; elsewhere the system's own haptic effects are, which follow the phone's tuning.
 */
class NativeHaptics(private val view: WebView) {
  private val vibrator: Vibrator? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      (view.context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
    } else {
      null
    }

  /** One step of a pattern: which primitive, how hard (0 to 1), and the pause before it in milliseconds. */
  private class Step(val primitive: Int, val strength: Float, val delayMs: Int = 0)

  private fun pattern(kind: String): List<Step>? = when (kind) {
    // A light click for an everyday action.
    "tap" -> listOf(Step(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.7f))
    // Passing over something: one click per slot.
    "tick" -> listOf(Step(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.6f))
    // Picking something up: a firm click and a lighter one just after.
    "pickup" -> listOf(Step(VibrationEffect.Composition.PRIMITIVE_CLICK, 1f), Step(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.6f, 45))
    // Letting it go: a deep thud.
    "drop" -> listOf(Step(VibrationEffect.Composition.PRIMITIVE_THUD, 0.75f))
    "success" -> listOf(Step(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.8f), Step(VibrationEffect.Composition.PRIMITIVE_CLICK, 1f, 70))
    "error" -> listOf(Step(VibrationEffect.Composition.PRIMITIVE_THUD, 0.8f), Step(VibrationEffect.Composition.PRIMITIVE_THUD, 0.8f, 90))
    else -> null
  }

  @JavascriptInterface
  fun perform(kind: String) {
    if (playPrimitives(kind)) return
    val sdk = Build.VERSION.SDK_INT
    val constant = when (kind) {
      "tap" -> HapticFeedbackConstants.CONTEXT_CLICK
      "tick" -> if (sdk >= 34) HapticFeedbackConstants.SEGMENT_FREQUENT_TICK else HapticFeedbackConstants.CLOCK_TICK
      "pickup" -> if (sdk >= 34) HapticFeedbackConstants.DRAG_START else HapticFeedbackConstants.LONG_PRESS
      "drop" -> if (sdk >= 30) HapticFeedbackConstants.CONFIRM else HapticFeedbackConstants.CONTEXT_CLICK
      "success" -> if (sdk >= 30) HapticFeedbackConstants.CONFIRM else HapticFeedbackConstants.CONTEXT_CLICK
      "error" -> if (sdk >= 30) HapticFeedbackConstants.REJECT else HapticFeedbackConstants.LONG_PRESS
      else -> return
    }
    // The page calls from its own thread; views must be touched on the UI thread.
    view.post { view.performHapticFeedback(constant) }
  }

  private fun playPrimitives(kind: String): Boolean {
    val v = vibrator ?: return false
    val steps = pattern(kind) ?: return false
    if (!v.areAllPrimitivesSupported(*steps.map { it.primitive }.toIntArray())) return false
    val composition = VibrationEffect.startComposition()
    for (s in steps) composition.addPrimitive(s.primitive, s.strength, s.delayMs)
    val effect = composition.compose()
    if (Build.VERSION.SDK_INT >= 33) {
      v.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_TOUCH))
    } else {
      v.vibrate(effect)
    }
    return true
  }
}
