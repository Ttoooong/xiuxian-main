import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';

/// Network image with caching, placeholder, and error fallback.
class AppImage extends StatelessWidget {
  final String? url;
  final double width;
  final double height;
  final BoxFit fit;
  final double borderRadius;
  final Widget? placeholder;
  final Widget? errorWidget;
  final String? semanticLabel;

  const AppImage({
    super.key,
    this.url,
    this.width = 120,
    this.height = 120,
    this.fit = BoxFit.cover,
    this.borderRadius = 12,
    this.placeholder,
    this.errorWidget,
    this.semanticLabel,
  });

  @override
  Widget build(BuildContext context) {
    if (url == null || url!.isEmpty) {
      return Semantics(
        label: semanticLabel,
        child: _buildPlaceholder(),
      );
    }

    return Semantics(
      label: semanticLabel,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: CachedNetworkImage(
          imageUrl: url!,
          width: width,
          height: height,
          fit: fit,
          memCacheWidth: (width * 2).toInt().clamp(64, 2048),
          memCacheHeight: (height * 2).toInt().clamp(64, 2048),
          placeholder: (_, __) => _buildPlaceholder(),
          errorWidget: (_, __, ___) => _buildError(),
        ),
      ),
    );
  }

  Widget _buildPlaceholder() {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: Colors.grey[200],
        borderRadius: BorderRadius.circular(borderRadius),
      ),
      child: placeholder ??
          Icon(Icons.image_outlined, size: width * 0.35, color: Colors.grey[400]),
    );
  }

  Widget _buildError() {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: Colors.grey[200],
        borderRadius: BorderRadius.circular(borderRadius),
      ),
      child: errorWidget ??
          Icon(Icons.broken_image_outlined, size: width * 0.35, color: Colors.grey[400]),
    );
  }
}